'use strict';

const h = require('../helpers');

let tenant; let otherTenant; let owner; let doctor; let otherOwner; let consultationId;

beforeAll(async () => {
  await h.resetDb();
  tenant = await h.createTenant('Clinical Clinic', 'clinical');
  otherTenant = await h.createTenant('Other Clinical Clinic', 'otherclinical');
  owner = (await h.loginAs('owner.clinical@test.com')).c;
  doctor = (await h.loginAs('doctor.clinical@test.com')).c;
  otherOwner = (await h.loginAs('owner.otherclinical@test.com')).c;
});

afterAll(async () => { await h.sequelize.close(); });

describe('clinical consultation routes and validation', () => {
  test('validates pagination and lists consultations without schema errors', async () => {
    const ok = await owner.get('/clinic/consultations?page=1&limit=100');
    expect(ok.status).toBe(200);
    expect(ok.body.data).toMatchObject({ items: [], total: 0, page: 1, limit: 100 });

    const invalid = await owner.get('/clinic/consultations?page=0&limit=101');
    expect(invalid.status).toBe(400);
    expect(invalid.body.code).toBe('VALIDATION_ERROR');
    expect(invalid.body.errors[0].field).toMatch(/page|limit/);
  });

  test('doctor can create and update a draft only for an assigned in-consultation appointment', async () => {
    const patientResponse = await owner.post('/clinic/operations/patients', { firstName: 'Clinical', lastName: 'Test Patient' });
    expect(patientResponse.status).toBe(201);
    const patientId = patientResponse.body.data.id;
    const appointment = await h.models.ClinicAppointment.create({
      clinicId: tenant.clinic.id, branchId: tenant.branch.id, patientId, doctorMembershipId: tenant.doctorM.id,
      appointmentDate: '2026-12-10', startTime: '10:00:00', endTime: '10:15:00', status: 'checked_in', createdBy: tenant.owner.id,
    });
    await h.models.ClinicQueueEntry.create({ clinicId: tenant.clinic.id, branchId: tenant.branch.id, appointmentId: appointment.id, queueDate: '2026-12-10', tokenNumber: 1, status: 'in_consultation' });

    const created = await doctor.post('/clinic/consultations', { appointmentId: appointment.id, branchId: tenant.branch.id, chiefComplaints: 'Persistent headache' });
    expect(created.status).toBe(201);
    consultationId = created.body.data.consultation.id;

    const updated = await doctor.patch(`/clinic/consultations/${consultationId}`, { treatmentPlan: 'Hydration and follow-up' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.consultation.treatmentPlan).toBe('Hydration and follow-up');
    expect((await doctor.patch('/clinic/consultations/not-an-id', { treatmentPlan: 'Invalid ID' })).status).toBe(400);

    const visibleToDoctor = await doctor.get('/clinic/consultations?page=1&limit=100');
    expect(visibleToDoctor.status).toBe(200);
    expect(visibleToDoctor.body.data.items.map((row) => row.id)).toContain(consultationId);
    const hiddenFromOtherTenant = await otherOwner.get('/clinic/consultations?page=1&limit=100');
    expect(hiddenFromOtherTenant.status).toBe(200);
    expect(hiddenFromOtherTenant.body.data.items).toHaveLength(0);
  });

  test('branch restrictions remain enforced and finalized notes cannot be changed', async () => {
    const restrictedBranch = await h.models.Branch.create({ clinicId: tenant.clinic.id, name: 'Restricted Branch', branchCode: 'REST' });
    expect((await doctor.get(`/clinic/consultations?branchId=${restrictedBranch.id}`)).status).toBe(403);

    const finalized = await doctor.post(`/clinic/consultations/${consultationId}/finalize`, {});
    expect(finalized.status).toBe(200);
    expect(finalized.body.data.consultation.status).toBe('finalized');
    const update = await doctor.patch(`/clinic/consultations/${consultationId}`, { chiefComplaints: 'Changed after finalize' });
    expect(update.status).toBe(400);
    expect((await otherOwner.post(`/clinic/consultations/${consultationId}/finalize`, {})).status).toBe(404);
  });
});

test('validateRequest rejects invalid schema configuration at route construction', () => {
  const validateRequest = require('../../src/middleware/validateRequest');
  expect(() => validateRequest(undefined, 'query')).toThrow(/expected a schema with safeParse\(\)/);
});
