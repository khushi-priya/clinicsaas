'use strict';

const { badRequest, AppError } = require('../utils/errors');

const cache = new Map();
let requestQueue = Promise.resolve();
let nextRequestAt = 0;
const CACHE_LIMIT = 200;

function getAddressPart(address, keys) {
  for (const key of keys) if (address[key]) return address[key];
  return '';
}

async function search(query) {
  const normalized = String(query || '').trim().replace(/\s+/g, ' ');
  if (normalized.length < 3 || normalized.length > 180) throw badRequest('Enter an address search between 3 and 180 characters.');
  const key = normalized.toLowerCase();
  if (cache.has(key)) return cache.get(key);

  const task = requestQueue.then(async () => {
    const delay = Math.max(0, nextRequestAt - Date.now());
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
    nextRequestAt = Date.now() + 1100;
    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.search = new URLSearchParams({ q: normalized, format: 'jsonv2', addressdetails: '1', limit: '5', countrycodes: 'in' });
    let response;
    try {
      response = await fetch(url, { headers: { 'User-Agent': 'ClinicSuite/1.0 (clinic business address lookup)', Accept: 'application/json' }, signal: AbortSignal.timeout(10000) });
    } catch {
      throw new AppError(502, 'Address search is temporarily unavailable.', { code: 'GEOCODER_UNAVAILABLE' });
    }
    if (!response.ok) throw new AppError(502, 'Address search is temporarily unavailable.', { code: 'GEOCODER_UNAVAILABLE' });
    const rows = await response.json();
    const results = rows.map((row) => {
      const a = row.address || {};
      return {
        displayName: row.display_name,
        latitude: row.lat,
        longitude: row.lon,
        address: {
          line1: [a.house_number, a.road || a.pedestrian || a.footway].filter(Boolean).join(' '),
          city: getAddressPart(a, ['city', 'town', 'village', 'municipality', 'county']),
          state: a.state || '', postalCode: a.postcode || '', country: a.country || '',
        },
      };
    });
    cache.set(key, results);
    if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value);
    return results;
  });
  requestQueue = task.catch(() => {});
  return task;
}

module.exports = { search };
