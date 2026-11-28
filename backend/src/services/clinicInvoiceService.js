'use strict';
const { Op } = require('sequelize');
const { sequelize, ClinicInvoice, ClinicInvoicePayment, ClinicPatient, BillingSetting, Branch, Clinic } = require('../models');
const { badRequest, notFound, conflict } = require('../utils/errors');
const audit = require('./auditService');
const razorpay = require('./razorpayService');

const toInvoice = (row) => ({ ...row.toJSON(), subtotal: Number(row.subtotal), discountAmount: Number(row.discountAmount), taxAmount: Number(row.taxAmount), total: Number(row.total), paidAmount: Number(row.paidAmount), balance: Math.max(0, Number(row.total) - Number(row.paidAmount)) });
function scopeWhere(ctx, scope) { const where = { clinicId: ctx.clinicId }; if (!scope?.allBranches) where.branchId = { [Op.in]: scope?.branchIds || [] }; return where; }

async function list(ctx, scope, query) {
  const where = scopeWhere(ctx, scope);
  if (query.status) where.status = query.status;
  const search = query.search?.trim();
  if (search) where[Op.or] = [
    { invoiceNumber: { [Op.like]: `%${search}%` } },
    { '$patient.firstName$': { [Op.like]: `%${search}%` } },
    { '$patient.lastName$': { [Op.like]: `%${search}%` } },
    { '$patient.patientNumber$': { [Op.like]: `%${search}%` } },
  ];
  const { rows, count } = await ClinicInvoice.findAndCountAll({ where, include: [{ model: ClinicPatient, as: 'patient', attributes: ['id','patientNumber','firstName','lastName','phone'] }], order: [['createdAt','DESC'],['id','DESC']], limit: query.limit, offset: (query.page - 1) * query.limit, distinct: true });
  return { items: rows.map(toInvoice), total: count, page: query.page, limit: query.limit };
}

async function create(req, ctx, scope, body, branch) {
  return sequelize.transaction(async (transaction) => {
    const patient = await ClinicPatient.findOne({ where: { id: body.patientId, clinicId: ctx.clinicId }, transaction, lock: transaction.LOCK.UPDATE });
    if (!patient) throw notFound('Patient not found in this clinic');
    const branchId = branch?.id ?? body.branchId ?? patient.branchId ?? null;
    if (patient.branchId && branchId && Number(patient.branchId) !== Number(branchId)) throw notFound('Patient not found in the selected branch');
    if (!scope.allBranches && (!branchId || !scope.branchIds.includes(Number(branchId)))) throw notFound('Patient not found in the selected branch');
    if (branchId) {
      const owned = await Branch.findOne({ where: { id: branchId, clinicId: ctx.clinicId, status: 'active' }, transaction });
      if (!owned) throw notFound('Branch not found in this clinic');
    }
    const settingBranchId = branchId || null;
    let setting = await BillingSetting.findOne({ where: { clinicId: ctx.clinicId, branchId: settingBranchId }, transaction, lock: transaction.LOCK.UPDATE });
    if (!setting && settingBranchId) setting = await BillingSetting.findOne({ where: { clinicId: ctx.clinicId, branchId: null }, transaction });
    if (!setting) throw badRequest('Save billing configuration before creating invoices.');
    const maxDiscount = Number(setting.discountPercent);
    const discountPercent = body.discountPercent ?? 0;
    if (discountPercent > maxDiscount) throw badRequest(`Discount cannot exceed the configured maximum of ${maxDiscount}%.`);
    const items = body.items.map((item) => ({ description: item.description, quantity: item.quantity, unitPrice: Number(item.unitPrice), amount: Math.round(item.quantity * Number(item.unitPrice) * 100) / 100 }));
    const subtotal = Math.round(items.reduce((sum, item) => sum + item.amount, 0) * 100) / 100;
    const discountAmount = Math.round(subtotal * discountPercent) / 100;
    const taxable = Math.max(0, subtotal - discountAmount);
    const taxAmount = Math.round(taxable * Number(setting.taxPercent)) / 100;
    const total = Math.round((taxable + taxAmount) * 100) / 100;
    const current = await BillingSetting.findOne({ where: { clinicId: ctx.clinicId, branchId: setting.branchId }, transaction, lock: transaction.LOCK.UPDATE });
    const invoiceNumber = `${current.invoicePrefix}-${String(current.nextInvoiceNumber).padStart(6, '0')}`;
    await current.update({ nextInvoiceNumber: current.nextInvoiceNumber + 1 }, { transaction });
    const invoice = await ClinicInvoice.create({ clinicId: ctx.clinicId, branchId, patientId: patient.id, invoiceNumber, items, subtotal, discountAmount, taxAmount, total, dueDate: body.dueDate || null, notes: body.notes || null, createdBy: req.user.id }, { transaction });
    await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: 'billing.invoice.created', entityType: 'invoice', entityId: invoice.id, req, metadata: { invoiceNumber, total }, transaction });
    return toInvoice(invoice);
  });
}

async function detail(ctx, scope, id) {
  const invoice = await ClinicInvoice.findOne({ where: { id, ...scopeWhere(ctx, scope) }, include: [{ model: ClinicPatient, as: 'patient', attributes: ['id','patientNumber','firstName','lastName','phone','email'] }, { model: ClinicInvoicePayment, as: 'payments', order: [['receivedAt','DESC']] }] });
  if (!invoice) throw notFound('Invoice not found');
  return toInvoice(invoice);
}

async function recordPayment(req, ctx, scope, id, body) {
  return sequelize.transaction(async (transaction) => {
    const invoice = await ClinicInvoice.findOne({ where: { id, ...scopeWhere(ctx, scope) }, transaction, lock: transaction.LOCK.UPDATE });
    if (!invoice) throw notFound('Invoice not found');
    if (invoice.status === 'void') throw badRequest('A void invoice cannot accept payments.');
    const balance = Math.round((Number(invoice.total) - Number(invoice.paidAmount)) * 100) / 100;
    if (Number(body.amount) > balance) throw badRequest(`Payment exceeds the outstanding balance (${balance.toFixed(2)}).`);
    const config = await BillingSetting.findOne({ where: { clinicId: ctx.clinicId, branchId: invoice.branchId }, transaction }) || await BillingSetting.findOne({ where: { clinicId: ctx.clinicId, branchId: null }, transaction });
    if (config?.paymentMethods?.length && !config.paymentMethods.includes(body.method)) throw badRequest('This payment method is not enabled in billing configuration.');
    const paidAmount = Math.round((Number(invoice.paidAmount) + Number(body.amount)) * 100) / 100;
    await ClinicInvoicePayment.create({ clinicId: ctx.clinicId, branchId: invoice.branchId, invoiceId: invoice.id, amount: body.amount, method: body.method, reference: body.reference || null, receivedAt: body.receivedAt || new Date(), recordedBy: req.user.id }, { transaction });
    await invoice.update({ paidAmount, status: paidAmount >= Number(invoice.total) ? 'paid' : 'partial' }, { transaction });
    await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: 'billing.invoice.payment_recorded', entityType: 'invoice', entityId: invoice.id, req, metadata: { amount: Number(body.amount), method: body.method }, transaction });
    return toInvoice(invoice);
  });
}

async function createRazorpayOrder(req, ctx, scope, id) {
  const invoice = await ClinicInvoice.findOne({ where: { id, ...scopeWhere(ctx, scope) }, include: [{ model: ClinicPatient, as: 'patient', attributes: ['id','firstName','lastName','email','phone'] }] });
  if (!invoice) throw notFound('Invoice not found');
  if (invoice.status === 'void') throw badRequest('A void invoice cannot accept payments.');
  const balance = Math.round((Number(invoice.total) - Number(invoice.paidAmount)) * 100) / 100;
  if (balance <= 0) throw conflict('This invoice has no outstanding balance.');
  const config = await BillingSetting.findOne({ where: { clinicId: ctx.clinicId, branchId: invoice.branchId } }) || await BillingSetting.findOne({ where: { clinicId: ctx.clinicId, branchId: null } });
  if (!config?.paymentMethods?.includes('razorpay')) throw badRequest('Razorpay is not enabled in this branch billing configuration.');
  const clinic = await Clinic.findByPk(ctx.clinicId, { attributes: ['id','name','currency'] });
  const currency = clinic?.currency || 'INR';
  if (currency !== 'INR') throw badRequest('Razorpay online invoice payments are currently configured for INR only.');
  const amount = Math.round(balance * 100);
  if (amount < 100) throw badRequest('Razorpay requires an online payment of at least ₹1.00.');
  const receipt = `c${ctx.clinicId}-i${invoice.id}-${Date.now()}`.slice(0, 40);
  const order = await razorpay.createOrder({
    amount, currency, receipt,
    notes: { clinicId: String(ctx.clinicId), invoiceId: String(invoice.id), patientId: String(invoice.patientId), actorId: String(req.user.id) },
  });
  await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: 'billing.razorpay.order_created', entityType: 'invoice', entityId: invoice.id, req, metadata: { orderId: order.id, amount: balance, currency } });
  return { keyId: razorpay.keyId(), orderId: order.id, amount: order.amount, currency: order.currency, invoiceNumber: invoice.invoiceNumber, patient: invoice.patient ? { name: `${invoice.patient.firstName} ${invoice.patient.lastName}`, email: invoice.patient.email, contact: invoice.patient.phone } : null };
}

async function verifyRazorpayPayment(req, ctx, scope, id, body) {
  const invoice = await ClinicInvoice.findOne({ where: { id, ...scopeWhere(ctx, scope) } });
  if (!invoice) throw notFound('Invoice not found');
  if (!razorpay.verifyCheckoutSignature(body.orderId, body.paymentId, body.signature)) throw badRequest('Razorpay payment signature is invalid.', { code: 'PAYMENT_SIGNATURE_INVALID' });

  // Trust server-created order metadata and provider status, never the browser-supplied amount or invoice total.
  const [order, payment] = await Promise.all([razorpay.fetchOrder(body.orderId), razorpay.fetchPayment(body.paymentId)]);
  if (order.notes?.clinicId !== String(ctx.clinicId) || order.notes?.invoiceId !== String(invoice.id) || order.notes?.patientId !== String(invoice.patientId)) throw notFound('Payment order not found for this invoice.');
  if (payment.order_id !== order.id || Number(payment.amount) !== Number(order.amount) || payment.currency !== order.currency || payment.status === 'failed') throw badRequest('The payment details do not match the invoice order.', { code: 'PAYMENT_ORDER_MISMATCH' });

  let captured = payment;
  if (payment.status === 'authorized') {
    captured = await razorpay.capturePayment(payment.id, Number(order.amount), order.currency);
  }
  if (captured.status !== 'captured') throw conflict('Razorpay has not confirmed a captured payment yet.', { code: 'PAYMENT_NOT_CAPTURED' });

  const result = await sequelize.transaction(async (transaction) => {
    const lockedInvoice = await ClinicInvoice.findOne({ where: { id: invoice.id, ...scopeWhere(ctx, scope) }, transaction, lock: transaction.LOCK.UPDATE });
    if (!lockedInvoice) throw notFound('Invoice not found');
    const prior = await ClinicInvoicePayment.findOne({ where: { gatewayPaymentId: captured.id, clinicId: ctx.clinicId }, transaction, lock: transaction.LOCK.UPDATE });
    if (prior) return toInvoice(lockedInvoice);
    const amount = Number(captured.amount) / 100;
    const balance = Math.round((Number(lockedInvoice.total) - Number(lockedInvoice.paidAmount)) * 100) / 100;
    if (lockedInvoice.status === 'void' || amount > balance) throw conflict('The invoice balance changed before this payment could be applied. Contact the clinic to reconcile the captured payment.', { code: 'PAYMENT_BALANCE_CHANGED' });
    const paidAmount = Math.round((Number(lockedInvoice.paidAmount) + amount) * 100) / 100;
    await ClinicInvoicePayment.create({ clinicId: ctx.clinicId, branchId: lockedInvoice.branchId, invoiceId: lockedInvoice.id, amount, method: 'razorpay', gatewayPaymentId: captured.id, reference: `Razorpay ${captured.id}`, receivedAt: captured.created_at ? new Date(Number(captured.created_at) * 1000) : new Date(), recordedBy: req.user.id }, { transaction });
    await lockedInvoice.update({ paidAmount, status: paidAmount >= Number(lockedInvoice.total) ? 'paid' : 'partial' }, { transaction });
    await audit.log({ userId: req.user.id, clinicId: ctx.clinicId, action: 'billing.invoice.razorpay_captured', entityType: 'invoice', entityId: lockedInvoice.id, req, metadata: { paymentId: captured.id, amount }, transaction });
    return toInvoice(lockedInvoice);
  });
  return result;
}

module.exports = { list, create, detail, recordPayment, createRazorpayOrder, verifyRazorpayPayment };
