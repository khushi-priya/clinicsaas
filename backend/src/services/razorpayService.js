'use strict';

const { AppError, badRequest } = require('../utils/errors');
const { env } = require('../config/environment');

function credentials() {
  const { keyId, keySecret } = env.razorpay;
  if (!keyId || !keySecret) throw badRequest('Online payments are not configured. Add Razorpay API credentials on the server.');
  return { keyId, keySecret };
}

async function request(path, { method = 'GET', body } = {}) {
  const { keyId, keySecret } = credentials();
  let response;
  try {
    response = await fetch(`https://api.razorpay.com/v1${path}`, {
      method,
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(12000),
    });
  } catch {
    throw new AppError(502, 'Razorpay is temporarily unavailable. No payment was recorded.', { code: 'PAYMENT_PROVIDER_UNAVAILABLE' });
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new AppError(502, 'Razorpay could not process this request. No payment was recorded.', { code: 'PAYMENT_PROVIDER_ERROR' });
  return data;
}

function verifyCheckoutSignature(orderId, paymentId, signature) {
  const { keySecret } = credentials();
  const expected = require('crypto').createHmac('sha256', keySecret).update(`${orderId}|${paymentId}`).digest();
  let received;
  try { received = Buffer.from(signature, 'hex'); } catch { return false; }
  return received.length === expected.length && require('crypto').timingSafeEqual(received, expected);
}

module.exports = {
  keyId: () => credentials().keyId,
  createOrder: (payload) => request('/orders', { method: 'POST', body: payload }),
  fetchOrder: (id) => request(`/orders/${encodeURIComponent(id)}`),
  fetchPayment: (id) => request(`/payments/${encodeURIComponent(id)}`),
  capturePayment: (id, amount, currency) => request(`/payments/${encodeURIComponent(id)}/capture`, { method: 'POST', body: { amount, currency } }),
  verifyCheckoutSignature,
};
