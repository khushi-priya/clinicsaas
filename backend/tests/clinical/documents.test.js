'use strict';

const h = require('../helpers');

let tenant;
let doctor;
let otherDoctor;
let documentId;
const granted = [];

beforeAll(async () => {
  await h.resetDb();
  tenant = await h.createTenant('Document Clinic', 'documents');
  const other = await h.createTenant('Other Document Clinic', 'otherdocuments');
  doctor = (await h.loginAs(`doctor.documents@test.com`)).c;
  otherDoctor = (await h.loginAs(`doctor.otherdocuments@test.com`)).c;
  const role = await h.role('doctor');
  const slugs = ['medical_records.documents.upload','medical_records.documents.finalize','medical_records.documents.release'];
  for (const slug of slugs) {
    const permission = await h.Permission.findOne({ where: { slug } });
    const [row, created] = await h.RolePermission.findOrCreate({ where: { roleId: role.id, permissionId: permission.id }, defaults: { roleId: role.id, permissionId: permission.id } });
    if (created) granted.push(row.id);
  }
  const patientResponse = await (await h.loginAs('owner.documents@test.com')).c.post('/clinic/operations/patients', { firstName: 'Asha', lastName: 'Test' });
  expect(patientResponse.status).toBe(201);
  const patientId = patientResponse.body.data.id;
  const appointment = await h.models.ClinicAppointment.create({
    clinicId: tenant.clinic.id, branchId: tenant.branch.id, patientId, doctorMembershipId: tenant.doctorM.id,
    appointmentDate: '2026-12-01', startTime: '10:00:00', endTime: '10:15:00', status: 'checked_in', createdBy: tenant.owner.id,
  });
  const upload = await doctor.agent.post('/api/v1/clinic/medical-documents')
    .set('X-CSRF-Token', doctor.csrf())
    .field('patientId', String(patientId)).field('branchId', String(tenant.branch.id))
    .field('category', 'lab_report').field('documentTitle', 'CBC report')
    .field('relatedEntityType', 'appointment').field('relatedEntityId', String(appointment.id))
    .attach('document', Buffer.from('%PDF-1.4\nClinicSuite test document\n%%EOF'), { filename: 'cbc.pdf', contentType: 'application/pdf' });
  expect(upload.status).toBe(201);
  expect(upload.body.data).not.toHaveProperty('storageKey');
  expect(upload.body.data).not.toHaveProperty('checksumSha256');
  documentId = upload.body.data.id;
});

afterAll(async () => {
  if (granted.length) await h.RolePermission.destroy({ where: { id: granted } });
  if (documentId) {
    const row = await h.models.PatientMedicalDocument.findByPk(documentId);
    if (row) await require('../../src/services/privateDocumentStorage').remove(row.storageKey);
  }
  await h.sequelize.close();
});

test('uploads private documents, scopes access, finalizes and releases patient files', async () => {
  const listed = await doctor.get('/clinic/medical-documents?search=CBC');
  expect(listed.status).toBe(200);
  expect(listed.body.data.items[0]).toMatchObject({ id: documentId, documentTitle: 'CBC report', status: 'uploaded' });
  expect(listed.body.data.items[0]).not.toHaveProperty('storageKey');

  const prematureRelease = await doctor.patch(`/clinic/medical-documents/${documentId}/status`, { status: 'released' });
  expect(prematureRelease.status).toBe(400);

  const preview = await doctor.agent.get(`/api/v1/clinic/medical-documents/${documentId}/preview`);
  expect(preview.status).toBe(200);
  expect(preview.headers['content-type']).toMatch(/application\/pdf/);

  const finalized = await doctor.patch(`/clinic/medical-documents/${documentId}/status`, { status: 'finalized' });
  expect(finalized.status).toBe(200);
  expect(finalized.body.data.finalizedAt).toBeTruthy();
  const released = await doctor.patch(`/clinic/medical-documents/${documentId}/status`, { status: 'released' });
  expect(released.status).toBe(200);
  expect(released.body.data).toMatchObject({ status: 'released', patientVisible: true });

  expect((await otherDoctor.agent.get(`/api/v1/clinic/medical-documents/${documentId}/download`)).status).toBe(404);
});
