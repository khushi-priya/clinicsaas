'use strict';

const h = require('../helpers');

describe('Super Admin dashboard', () => {
  let admin;

  beforeAll(async () => {
    await h.resetDb();
    await h.seedSuperAdmin();

    const clinic = await h.models.Clinic.create({
      name: 'Dashboard Clinic', slug: 'dashboard-clinic', email: 'dashboard@clinic.test', status: 'pending',
    });
    const owner = await h.createUser({ name: 'Dashboard Owner', email: 'dashboard-owner@test.com' });
    const doctor = await h.createUser({ name: 'Dashboard Doctor', email: 'dashboard-doctor@test.com' });
    const ownerRole = await h.role('clinic_owner');
    const doctorRole = await h.role('doctor');
    await h.models.ClinicMembership.create({ userId: owner.id, clinicId: clinic.id, roleId: ownerRole.id, status: 'active' });
    await h.models.ClinicMembership.create({ userId: doctor.id, clinicId: clinic.id, roleId: doctorRole.id, status: 'active' });
    const branch = await h.models.Branch.create({ clinicId: clinic.id, name: 'Main Branch', branchCode: 'MAIN' });
    await h.models.ClinicApprovalRequest.create({ clinicId: clinic.id, status: 'pending' });
    await h.models.ClinicPatient.create({ clinicId: clinic.id, patientNumber: 'DASH-001', firstName: 'Test', lastName: 'Patient', createdBy: owner.id });
    await h.models.AuditLog.create({ userId: owner.id, clinicId: clinic.id, action: 'clinic.registered', entityType: 'clinic', entityId: String(clinic.id) });
    expect(branch.clinicId).toBe(clinic.id);

    admin = (await h.loginAs(process.env.SUPER_ADMIN_EMAIL, process.env.SUPER_ADMIN_PASSWORD, 'admin')).c;
  });

  test('returns real database totals, pending requests and recent audit activity for a date range', async () => {
    const now = new Date();
    const start = new Date(now); start.setDate(start.getDate() - 1); start.setHours(0, 0, 0, 0);
    const end = new Date(now); end.setDate(end.getDate() + 1); end.setHours(0, 0, 0, 0);
    const response = await admin.get(`/super-admin/dashboard?period=custom&startDate=${encodeURIComponent(start.toISOString())}&endDate=${encodeURIComponent(end.toISOString())}`);

    expect(response.status).toBe(200);
    expect(response.body.data.stats).toMatchObject({
      totalClinics: 1,
      pendingRequests: 1,
      approvedClinics: 0,
      rejectedClinics: 0,
      suspendedClinics: 0,
      activeClinics: 0,
      totalClinicAdministrators: 1,
      totalClinicStaff: 1,
      totalPatients: 1,
      totalBranches: 1,
      activeSubscriptions: 0,
    });
    expect(response.body.data.stats.totalUsers).toBeGreaterThanOrEqual(3);
    expect(response.body.data.recentRequests).toHaveLength(1);
    expect(response.body.data.activity).toEqual(expect.arrayContaining([
      expect.objectContaining({ label: 'New clinic registered', clinicName: 'Dashboard Clinic' }),
    ]));
    expect(response.body.data.subscriptionMetricsAvailable).toBe(true);
  });

  test('validates custom date ranges and continues to enforce Super Admin authorization', async () => {
    expect((await admin.get('/super-admin/dashboard?period=custom')).status).toBe(400);
    const owner = (await h.createTenant('Non Admin Tenant', 'nonadmin')).owner;
    const staff = (await h.loginAs(owner.email)).c;
    expect((await staff.get('/super-admin/dashboard')).status).toBe(403);
  });
});
