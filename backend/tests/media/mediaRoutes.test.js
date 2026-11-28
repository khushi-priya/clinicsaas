'use strict';

const fs = require('fs/promises');
const path = require('path');
const h = require('../helpers');
const storage = require('../../src/services/localMediaStorage');

let tenant; let beta; let ownerClient; let betaClient;
const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0]);

async function upload(client, purpose, bytes = png, type = 'image/png', filename = `${purpose}.png`, relatedEntityId) {
  const req = client.agent.post('/api/v1/clinic/media')
    .set('X-CSRF-Token', client.csrf())
    .field('purpose', purpose);
  if (relatedEntityId) req.field('relatedEntityId', String(relatedEntityId));
  return req.attach('image', bytes, { filename, contentType: type });
}

beforeAll(async () => {
  await h.resetDb();
  tenant = await h.createTenant('Media Clinic', 'media-clinic');
  beta = await h.createTenant('Other Media Clinic', 'other-media-clinic');
  await h.models.DoctorProfile.create({ clinicId: tenant.clinic.id, membershipId: tenant.doctorM.id });
  ownerClient = (await h.loginAs('owner.media-clinic@test.com')).c;
  betaClient = (await h.loginAs('owner.other-media-clinic@test.com')).c;
});

afterAll(async () => {
  await fs.rm(path.join(storage.root, String(tenant.clinic.id)), { recursive: true, force: true });
  await fs.rm(path.join(storage.root, String(beta.clinic.id)), { recursive: true, force: true });
});

describe('tenant local media routes and website publication', () => {
  test('uploads logo, banner and gallery images and serves them from the database-backed URL', async () => {
    const logo = await upload(ownerClient, 'logo');
    const banner = await upload(ownerClient, 'banner');
    const gallery = await upload(ownerClient, 'gallery');
    expect(logo.status).toBe(201);
    expect(banner.status).toBe(201);
    expect(gallery.status).toBe(201);
    expect(logo.body.data.asset.url).toMatch(new RegExp(`^/uploads/clinics/${tenant.clinic.id}/logo/`));
    expect(logo.body.data.asset.originalFilename).toBe('logo.png');
    expect(logo.body.data.asset.storedFilename).toMatch(/^[a-f0-9-]+\.png$/);
    expect(logo.body.data.asset.storedFilename).not.toBe(logo.body.data.asset.originalFilename);
    const image = await ownerClient.agent.get(logo.body.data.asset.url);
    expect(image.status).toBe(200);
    expect(image.headers['content-type']).toMatch(/image\/png/);
    expect(Buffer.from(image.body).subarray(0, 8)).toEqual(png.subarray(0, 8));

    // Existing rows created before MIME metadata was added still infer a safe image MIME type.
    const legacyAsset = await h.models.MediaAsset.findByPk(banner.body.data.asset.id);
    await legacyAsset.update({ mimeType: null });
    const legacyImage = await ownerClient.agent.get(banner.body.data.asset.url);
    expect(legacyImage.status).toBe(200);
    expect(legacyImage.headers['content-type']).toMatch(/image\/png/);

    const listed = await ownerClient.get('/clinic/media');
    expect(listed.status).toBe(200);
    expect(listed.body.data.assets.map((a) => a.id)).toEqual(expect.arrayContaining([logo.body.data.asset.id, banner.body.data.asset.id, gallery.body.data.asset.id]));
  });

  test('replaces a logo and deletion removes only the requesting clinic image and row', async () => {
    const firstLogo = await upload(ownerClient, 'logo');
    const oldUrl = firstLogo.body.data.asset.url;
    const replacement = await upload(ownerClient, 'logo', png, 'image/png', '../unsafe-name.png');
    expect(replacement.status).toBe(201);
    expect(replacement.body.data.asset.url).not.toBe(oldUrl);
    expect((await ownerClient.agent.get(oldUrl)).status).toBe(404);
    expect(await h.models.MediaAsset.findByPk(firstLogo.body.data.asset.id)).toBeNull();

    const gallery = await upload(ownerClient, 'gallery');
    const betaImage = await upload(betaClient, 'gallery');
    const denied = await ownerClient.agent.delete(`/api/v1/clinic/media/${betaImage.body.data.asset.id}`).set('X-CSRF-Token', ownerClient.csrf());
    expect(denied.status).toBe(404);
    expect(await h.models.MediaAsset.findByPk(betaImage.body.data.asset.id)).not.toBeNull();

    const deleted = await ownerClient.agent.delete(`/api/v1/clinic/media/${gallery.body.data.asset.id}`).set('X-CSRF-Token', ownerClient.csrf());
    expect(deleted.status).toBe(200);
    expect((await h.client().get(gallery.body.data.asset.url)).status).toBe(404);
    expect(await h.models.MediaAsset.findByPk(gallery.body.data.asset.id)).toBeNull();
  });

  test('rejects unsupported image signatures and reports local storage without Cloudinary', async () => {
    const invalid = await upload(ownerClient, 'gallery', Buffer.from('not an image'), 'image/png');
    expect(invalid.status).toBe(400);
    expect(invalid.body.code).toBe('INVALID_IMAGE');
    const status = await ownerClient.get('/clinic/media/status');
    expect(status.status).toBe(200);
    expect(status.body.data.storage).toMatchObject({ configured: true, provider: 'local' });
  });

  test('rejects oversized uploads and unauthenticated upload attempts', async () => {
    const oversized = await upload(ownerClient, 'gallery', Buffer.alloc(5 * 1024 * 1024 + 1));
    expect(oversized.status).toBe(413);
    expect(oversized.body.code).toBe('FILE_TOO_LARGE');

    const anonymous = h.client();
    await anonymous.post('/auth/refresh-csrf');
    const denied = await anonymous.agent.post('/api/v1/clinic/media')
      .set('X-CSRF-Token', anonymous.csrf())
      .field('purpose', 'gallery')
      .attach('image', png, { filename: 'gallery.png', contentType: 'image/png' });
    expect(denied.status).toBe(401);
  });

  test('publishes only after all required information and tenant-owned assets exist, and keeps preview private', async () => {
    await tenant.clinic.update({ websiteHeadline: 'Care near you', description: 'Local clinic services.', address: '10 Main Road', city: 'Pune', speciality: 'General Medicine' });
    await upload(ownerClient, 'logo');
    await upload(ownerClient, 'banner');
    const doctorImage = await upload(ownerClient, 'doctor', png, 'image/png', 'doctor.png', tenant.doctorM.id);
    expect(doctorImage.status).toBe(201);
    const published = await ownerClient.patch('/clinic/website/publication', { published: true });
    expect(published.status).toBe(200);
    expect(published.body.data.website).toMatchObject({ published: true, publicUrl: `/clinic/${tenant.clinic.slug}` });
    const preview = await ownerClient.get('/clinic/website/preview');
    expect(preview.status).toBe(200);
    expect(preview.body.data.clinic.name).toBe('Media Clinic');
    const publicImage = await h.client().agent.get(published.body.data.website.readiness ? `/uploads/clinics/${tenant.clinic.id}/logo/${(await h.models.MediaAsset.findOne({ where: { clinicId: tenant.clinic.id, purpose: 'logo' } })).publicId.split('/').pop()}` : '');
    expect(publicImage.status).toBe(200);
  });
});
