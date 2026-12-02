'use strict';

const h = require('../helpers');
const { normalizeSpeciality, uniqueSpecialities } = require('../../src/services/publicWebsiteService');

let alpha; let beta; let alphaOwner; let betaOwner;

beforeAll(async () => {
  await h.resetDb();
  alpha = await h.createTenant('Alpha Clinic', 'alpha-site');
  beta = await h.createTenant('Beta Clinic', 'beta-site');
  alphaOwner = (await h.loginAs('owner.alpha-site@test.com')).c;
  betaOwner = (await h.loginAs('owner.beta-site@test.com')).c;
});

describe('public clinic website', () => {
  test('normalizes common care-area spelling variants and removes duplicate labels', () => {
    expect(normalizeSpeciality(' Dermatlology ')).toBe('Dermatology');
    expect(normalizeSpeciality('Dentist')).toBe('Dentistry');
    expect(uniqueSpecialities(['Dermatlology', 'Dermatology', 'Dentist', 'Dentistry'])).toEqual(['Dentistry', 'Dermatology']);
  });

  test('does not expose an unpublished clinic', async () => {
    const response = await h.client().get(`/public/clinics/${alpha.clinic.slug}`);
    expect(response.status).toBe(404);
  });

  test('profile, asset list and configuration status remain available without Cloudinary', async () => {
    const [profile, assets, status, readiness] = await Promise.all([
      alphaOwner.get('/clinic/profile'), alphaOwner.get('/clinic/media'), alphaOwner.get('/clinic/media/status'), alphaOwner.get('/clinic/website/readiness'),
    ]);
    expect(profile.status).toBe(200);
    expect(profile.body.data.profile.name).toBe('Alpha Clinic');
    expect(assets.status).toBe(200);
    expect(status.status).toBe(200);
    expect(status.body.data.storage).toMatchObject({ configured: true, provider: 'local' });
    expect(readiness.status).toBe(200);
    expect(readiness.body.data.readiness.ready).toBe(false);
  });

  test('preview is authenticated and publication rejects missing requirements with actionable fields', async () => {
    const preview = await alphaOwner.get('/clinic/website/preview');
    expect(preview.status).toBe(200);
    expect(preview.body.data.clinic.name).toBe('Alpha Clinic');
    expect(preview.body.data.clinic.websitePublished).toBe(false);

    const response = await alphaOwner.patch('/clinic/website/publication', { published: true });
    expect(response.status).toBe(422);
    expect(response.body.code).toBe('WEBSITE_NOT_READY');
    expect(response.body.errors.map((item) => item.field)).toContain('logo');
    expect(response.body.errors.map((item) => item.field)).toContain('cover');
  });

  test('public discovery only returns active published clinic data', async () => {
    await alpha.clinic.update({ websitePublished: true, speciality: 'Family Medicine', city: 'Pune' });
    const response = await h.client().get('/public/discover?city=Pune');
    expect(response.status).toBe(200);
    expect(response.body.data.clinics.map((clinic) => clinic.slug)).toContain(alpha.clinic.slug);
    expect(response.body.data.clinics.map((clinic) => clinic.slug)).not.toContain(beta.clinic.slug);
    expect(response.body.data.specialities).toContain('Family Medicine');
    expect(response.body.data.clinics[0]).not.toHaveProperty('rating');
  });
});
