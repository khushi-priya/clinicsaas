'use strict';

const h = require('../helpers');

let abc; let xyz; let abcOwner; let xyzOwner;

beforeAll(async () => {
  await h.resetDb();
  abc = await h.createTenant('ABC Clinic', 'abc');
  xyz = await h.createTenant('XYZ Clinic', 'xyz');
  abcOwner = (await h.loginAs('owner.abc@test.com')).c;
  xyzOwner = (await h.loginAs('owner.xyz@test.com')).c;
});

describe('ABC Clinic vs XYZ Clinic', () => {
  test('clinic patient records are tenant-scoped and do not expose clinical history in the directory', async () => {
    const created = await abcOwner.post('/clinic/operations/patients', { firstName: 'Clinic', lastName: 'Patient', phone: '9811223344', medicalHistory: 'Sensitive detail' });
    expect(created.status).toBe(201);
    expect(created.body.data.patientNumber).toMatch(/^P-/);
    const listing = await abcOwner.get('/clinic/operations/patients?q=Clinic');
    expect(listing.status).toBe(200);
    expect(listing.body.data.items).toHaveLength(1);
    expect(listing.body.data.items[0].medicalHistory).toBeUndefined();
    expect((await xyzOwner.get(`/clinic/operations/patients/${created.body.data.id}`)).status).toBe(404);
    expect((await abcOwner.post('/clinic/operations/patients', { firstName: 'Duplicate', lastName: 'Patient', phone: '9811223344' })).status).toBe(409);
  });

  test('owner updates clinic profile, general settings and clinic hours; records are tenant-scoped', async () => {
    const profile = await abcOwner.patch('/clinic/profile', {
      name: 'ABC Updated Clinic', description: 'Updated profile', speciality: 'General practice', additionalSpecialities: ['Dental', 'Eye'], website: 'https://abc.example.test',
    });
    expect(profile.status).toBe(200);
    expect(profile.body.data.profile.additionalSpecialities).toEqual(['Dental', 'Eye']);
    await xyz.clinic.reload();
    expect(xyz.clinic.name).toBe('XYZ Clinic');

    const settings = await abcOwner.patch('/clinic/settings', { timeZone: 'Asia/Kolkata', currency: 'INR', dateFormat: 'DD/MM/YYYY', language: 'en-IN' });
    expect(settings.status).toBe(200);
    expect(settings.body.data.settings.general.timeZone).toBe('Asia/Kolkata');
    expect((await abcOwner.patch('/clinic/settings', { timeZone: 'Mars/Olympus' })).status).toBe(400);

    const hours = await abcOwner.put('/clinic/working-hours', {
      workingHours: [{ dayOfWeek: 1, sessions: [{ startTime: '09:00', endTime: '12:00' }, { startTime: '13:00', endTime: '17:00' }] }],
      holidays: [{ startDate: '2027-01-26', endDate: '2027-01-26', name: 'Republic Day', kind: 'holiday' }],
    });
    expect(hours.status).toBe(200);
    expect(hours.body.data.workingHours.find((day) => day.dayOfWeek === 1).sessions).toHaveLength(2);
    expect((await abcOwner.get('/clinic/working-hours')).body.data.holidays).toHaveLength(1);
    const overlap = await abcOwner.put('/clinic/working-hours', {
      workingHours: [], holidays: [
        { startDate: '2027-01-01', endDate: '2027-01-03', name: 'A', kind: 'closure' },
        { startDate: '2027-01-02', endDate: '2027-01-04', name: 'B', kind: 'holiday' },
      ],
    });
    expect(overlap.status).toBe(400);

    const logs = await abcOwner.get('/clinic/audit-logs?action=clinic.profile.updated');
    expect(logs.status).toBe(200);
    expect(logs.body.data.items.some((item) => item.action === 'clinic.profile.updated')).toBe(true);
    expect((await xyzOwner.get('/clinic/audit-logs')).body.data.items.some((item) => item.action === 'clinic.profile.updated')).toBe(false);
  });

  test('doctor profiles and schedules update an existing employee and remain clinic-scoped', async () => {
    const newBranch = await abcOwner.post('/clinic/branches', { name: 'Doctor East', branchCode: 'DOC-EAST' });
    expect(newBranch.status).toBe(201);
    const profile = await abcOwner.put(`/clinic/doctors/${abc.doctorM.id}`, {
      qualifications: 'MBBS, MD', specialities: ['Internal medicine'], registrationNumber: 'REG-123', experienceYears: 8, biography: 'Clinic physician',
      branchIds: [abc.branch.id, newBranch.body.data.branch.id],
      branchSettings: [
        { branchId: abc.branch.id, consultationFee: 400, slotMinutes: 20 },
        { branchId: newBranch.body.data.branch.id, consultationFee: 450, slotMinutes: 30 },
      ],
      schedules: [
        { branchId: abc.branch.id, dayOfWeek: 1, sessions: [{ startTime: '09:00', endTime: '12:00', slotMinutes: 20 }] },
        { branchId: newBranch.body.data.branch.id, dayOfWeek: 3, sessions: [{ startTime: '14:00', endTime: '17:00', slotMinutes: 30 }] },
      ],
    });
    expect(profile.status).toBe(200);
    expect(profile.body.data.doctor.userId).toBe(abc.doctor.id); // no duplicate doctor account created
    expect(profile.body.data.doctor.branches).toHaveLength(2);
    expect(profile.body.data.doctor.branchSettings.map((item) => item.consultationFee)).toEqual(expect.arrayContaining([400, 450]));
    expect(profile.body.data.doctor.schedules).toHaveLength(2);
    expect((await xyzOwner.get(`/clinic/doctors/${abc.doctorM.id}`)).status).toBe(404);

    const overlap = await abcOwner.put(`/clinic/doctors/${abc.doctorM.id}`, {
      qualifications: 'MBBS', specialities: [], branchIds: [abc.branch.id], branchSettings: [{ branchId: abc.branch.id, consultationFee: null, slotMinutes: 15 }],
      schedules: [{ branchId: abc.branch.id, dayOfWeek: 2, sessions: [{ startTime: '09:00', endTime: '13:00' }, { startTime: '12:00', endTime: '15:00' }] }],
    });
    expect(overlap.status).toBe(400);
  });

  test('doctor leave blocks branch appointments, can be cancelled, and remains tenant scoped', async () => {
    const configured = await abcOwner.put(`/clinic/doctors/${abc.doctorM.id}`, {
      qualifications: 'MBBS', specialities: ['General medicine'], branchIds: [abc.branch.id],
      branchSettings: [{ branchId: abc.branch.id, consultationFee: 400, slotMinutes: 30 }],
      schedules: [{ branchId: abc.branch.id, dayOfWeek: 1, sessions: [{ startTime: '09:00', endTime: '12:00', slotMinutes: 30 }] }],
    });
    expect(configured.status).toBe(200);
    const patient = await abcOwner.post('/clinic/operations/patients', { firstName: 'Leave', lastName: 'Patient', phone: '9811223345' });
    expect(patient.status).toBe(201);
    const slotsUrl = `/clinic/operations/appointment-slots?branchId=${abc.branch.id}&doctorMembershipId=${abc.doctorM.id}&date=2027-03-01`;
    expect((await abcOwner.get(slotsUrl)).body.data.slots).toContain('09:00');
    const leave = await abcOwner.post(`/clinic/doctors/${abc.doctorM.id}/leaves`, { branchId: abc.branch.id, startDate: '2027-03-01', endDate: '2027-03-01', reason: 'Annual leave' });
    expect(leave.status).toBe(200);
    const leaveId = leave.body.data.doctor.leaves[0].id;
    const booking = { branchId: abc.branch.id, patientId: patient.body.data.id, doctorMembershipId: abc.doctorM.id, appointmentDate: '2027-03-01', startTime: '09:00', durationMinutes: 30 };
    const blocked = await abcOwner.post('/clinic/operations/appointments', booking);
    expect(blocked.status).toBe(400);
    expect(blocked.body.code).toBe('DOCTOR_ON_LEAVE');
    expect((await abcOwner.get(slotsUrl)).body.data.slots).toEqual([]);
    expect((await xyzOwner.patch(`/clinic/doctors/${abc.doctorM.id}/leaves/${leaveId}/cancel`, {})).status).toBe(404);
    const cancelled = await abcOwner.patch(`/clinic/doctors/${abc.doctorM.id}/leaves/${leaveId}/cancel`, {});
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data.doctor.leaves[0].status).toBe('cancelled');
    expect((await abcOwner.post('/clinic/operations/appointments', booking)).status).toBe(201);
    const hours = await abcOwner.patch(`/clinic/branches/${abc.branch.id}`, { workingHours: [{ dayOfWeek: 2, sessions: [{ startTime: '09:00', endTime: '12:00' }] }] });
    expect(hours.status).toBe(200);
    const closedMonday = await abcOwner.get(slotsUrl);
    expect(closedMonday.body.data.slots).toEqual([]);
    expect(closedMonday.body.data.reason).toMatch(/closed/i);
    await h.models.ClinicAppointment.destroy({ where: { clinicId: abc.clinic.id, patientId: patient.body.data.id } });
    await h.models.ClinicPatient.destroy({ where: { id: patient.body.data.id, clinicId: abc.clinic.id } });
  });

  test('billing configuration is stored per clinic with optional branch overrides', async () => {
    const clinicConfig = await abcOwner.patch('/clinic/billing-settings', {
      invoicePrefix: 'ABC', nextInvoiceNumber: 120, taxPercent: 5, discountPercent: 10,
      paymentMethods: ['cash', 'upi'], invoiceFooter: 'Thank you', paymentTermsDays: 15, includeClinicDetails: true,
    });
    expect(clinicConfig.status).toBe(200);
    expect(clinicConfig.body.data.settings.invoicePrefix).toBe('ABC');
    const inherited = await abcOwner.get(`/clinic/billing-settings?branchId=${abc.branch.id}`);
    expect(inherited.body.data.source).toBe('clinic_default');
    const branchConfig = await abcOwner.patch(`/clinic/billing-settings?branchId=${abc.branch.id}`, {
      invoicePrefix: 'MAIN', nextInvoiceNumber: 1, taxPercent: 0, discountPercent: 0,
      paymentMethods: ['cash'], invoiceFooter: '', paymentTermsDays: null, includeClinicDetails: true,
    });
    expect(branchConfig.status).toBe(200);
    expect(branchConfig.body.data.source).toBe('branch');
    expect(branchConfig.body.data.settings.invoicePrefix).toBe('MAIN');
    expect((await abcOwner.get('/clinic/billing-settings')).body.data.settings.invoicePrefix).toBe('ABC');
    expect((await abcOwner.get(`/clinic/billing-settings?branchId=${xyz.branch.id}`)).status).toBe(404);
  });

  test('services and packages persist branch availability and remain tenant-scoped', async () => {
    const service = await abcOwner.post('/clinic/services', {
      name: 'General consultation', description: 'Initial consultation', category: 'Consultation', price: 500,
      specialities: ['General practice'], branchIds: [abc.branch.id],
    });
    expect(service.status).toBe(201);
    const serviceId = service.body.data.service.id;
    expect(service.body.data.service.branches.map((branch) => branch.id)).toEqual([abc.branch.id]);
    expect((await xyzOwner.get(`/clinic/services/${serviceId}`)).status).toBe(404);

    const changed = await abcOwner.patch(`/clinic/services/${serviceId}`, {
      name: 'General consultation', description: 'Updated', category: 'Consultation', price: 550,
      specialities: ['General practice'], branchIds: [abc.branch.id], status: 'active',
    });
    expect(changed.status).toBe(200);
    expect(changed.body.data.service.price).toBe(550);
    const pack = await abcOwner.post('/clinic/packages', {
      name: 'Welcome package', description: 'Two visits', price: 900, validityDays: 60, usageLimit: 2,
      branchIds: [abc.branch.id], services: [{ serviceId, quantity: 2 }],
    });
    expect(pack.status).toBe(201);
    expect(pack.body.data.package.services).toEqual(expect.arrayContaining([expect.objectContaining({ id: serviceId, quantity: 2 })]));
    expect((await xyzOwner.get(`/clinic/packages/${pack.body.data.package.id}`)).status).toBe(404);
    const mismatch = await abcOwner.post('/clinic/packages', {
      name: 'Invalid package', price: 500, validityDays: 30, usageLimit: null,
      branchIds: [abc.branch.id], services: [{ serviceId: 999999, quantity: 1 }],
    });
    expect(mismatch.status).toBe(400);
  });

  test('clinic dashboard returns permission-aware metrics scoped to the active tenant and branch', async () => {
    const overview = await abcOwner.get('/clinic/dashboard/overview');
    expect(overview.status).toBe(200);
    expect(overview.body.data.clinic.id).toBe(abc.clinic.id);
    expect(overview.body.data.metrics.activeDoctors).toMatchObject({ available: true, value: 1 });
    expect(overview.body.data.metrics.activeEmployees).toMatchObject({ available: true, value: 2 });
    expect(overview.body.data.metrics.patients).toMatchObject({ available: true, value: 1 });
    expect(overview.body.data.metrics.appointments).toMatchObject({ available: true, value: 0 });
    expect(overview.body.data.appointments).toMatchObject({ available: true, items: [] });
    expect((await abcOwner.get(`/clinic/dashboard/overview?branchId=${xyz.branch.id}`)).status).toBe(404);

    const doctor = (await h.loginAs('doctor.abc@test.com')).c;
    const restricted = await doctor.get(`/clinic/dashboard/overview?branchId=${abc.branch.id}`);
    expect(restricted.status).toBe(200);
    expect(restricted.body.data.metrics.activeDoctors).toMatchObject({ available: false, reason: 'permission_required' });
  });

  test('doctor schedules and leave are omitted without the schedule-view permission', async () => {
    const role = await abcOwner.post('/clinic/roles', { name: 'People Directory Viewer', permissions: ['employees.view'] });
    expect(role.status).toBe(201);
    const user = await h.createUser({ name: 'Limited Viewer', email: 'limited.viewer@test.com' });
    const membership = await h.addMember(abc.clinic, user, role.body.data.role.id, { branches: [abc.branch] });
    const viewer = (await h.loginAs(user.email)).c;
    const response = await viewer.get(`/clinic/doctors/${abc.doctorM.id}`);
    expect(response.status).toBe(200);
    expect(response.body.data.doctor.profile.qualifications).toBe('MBBS');
    expect(response.body.data.doctor.schedules).toEqual([]);
    expect(response.body.data.doctor.leaves).toEqual([]);
    await h.models.UserBranch.destroy({ where: { userId: user.id, clinicId: abc.clinic.id } });
    await membership.destroy();
    await h.models.User.destroy({ where: { id: user.id } });
    await h.models.RolePermission.destroy({ where: { roleId: role.body.data.role.id } });
    await h.models.Role.destroy({ where: { id: role.body.data.role.id } });
  });

  test('owner lists only their own clinic users', async () => {
    const res = await abcOwner.get('/clinic/employees');
    const emails = res.body.data.items.map((e) => e.email);
    expect(emails).toEqual(expect.arrayContaining(['owner.abc@test.com', 'doctor.abc@test.com']));
    expect(emails.some((e) => e.includes('xyz'))).toBe(false);
  });

  test("ABC owner cannot read, edit, suspend or re-invite XYZ's users (404, same as non-existent)", async () => {
    const id = xyz.doctorM.id;
    expect((await abcOwner.get(`/clinic/employees/${id}`)).status).toBe(404);
    expect((await abcOwner.patch(`/clinic/employees/${id}`, { employmentType: 'contract' })).status).toBe(404);
    expect((await abcOwner.patch(`/clinic/employees/${id}/status`, { status: 'suspended' })).status).toBe(404);
    expect((await abcOwner.post(`/clinic/employees/${id}/resend-invitation`)).status).toBe(404);
    expect((await abcOwner.post(`/clinic/employees/${id}/revoke-invitation`)).status).toBe(404);
    expect((await abcOwner.get('/clinic/employees/999999')).status).toBe(404);
    await xyz.doctorM.reload();
    expect(xyz.doctorM.status).toBe('active');
  });

  test("ABC employee cannot access XYZ roles; ABC cannot see or change XYZ's custom roles", async () => {
    const xr = await xyzOwner.post('/clinic/roles', { name: 'XYZ Secret Role', permissions: ['patients.view'] });
    const xid = xr.body.data.role.id;
    const list = await abcOwner.get('/clinic/roles');
    expect(list.body.data.roles.map((r) => r.name)).not.toContain('XYZ Secret Role');
    expect((await abcOwner.get(`/clinic/roles/${xid}`)).status).toBe(404);
    expect((await abcOwner.patch(`/clinic/roles/${xid}`, { name: 'owned' })).status).toBe(404);
    expect((await abcOwner.put(`/clinic/roles/${xid}/permissions`, { permissions: [] })).status).toBe(404);
    expect((await abcOwner.del(`/clinic/roles/${xid}`)).status).toBe(404);
    expect((await abcOwner.post(`/clinic/roles/${xid}/duplicate`, {})).status).toBe(404);
    // an ABC employee without role permissions is refused outright
    const doc = (await h.loginAs('doctor.abc@test.com')).c;
    expect((await doc.get(`/clinic/roles/${xid}`)).status).toBe(403);
    expect((await doc.get('/clinic/roles')).status).toBe(403);
  });

  test("ABC cannot assign XYZ's custom role to an employee", async () => {
    const xr = await xyzOwner.post('/clinic/roles', { name: 'XYZ Assignable', permissions: ['patients.view'] });
    const res = await abcOwner.post('/clinic/employees', { name: 'Intruder', email: 'intruder@test.com', roleId: xr.body.data.role.id });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_ROLE');
    // and cannot switch an existing employee onto it either
    const res2 = await abcOwner.patch(`/clinic/employees/${abc.receptionM.id}`, { roleId: xr.body.data.role.id });
    expect(res2.status).toBe(400);
    expect(await h.models.User.count({ where: { email: 'intruder@test.com' } })).toBe(0);
  });

  test('a doctor cannot switch clinics by modifying a request (body, query, header, URL)', async () => {
    const doc = (await h.loginAs('doctor.abc@test.com')).c;
    const sel = await doc.post('/auth/select-clinic', { clinicId: xyz.clinic.id });
    expect(sel.status).toBe(403);
    expect(sel.body.code).toBe('CLINIC_NOT_ALLOWED');
    const bogus = await doc.post('/auth/select-clinic', { clinicId: 987654 });
    expect(bogus.status).toBe(403);
    expect(bogus.body.message).toBe(sel.body.message);
    // injected tenant hints are ignored: the session decides
    const me = await doc.agent.get(`/api/v1/auth/me?clinicId=${xyz.clinic.id}`).set('x-clinic-id', String(xyz.clinic.id));
    expect(me.body.data.activeClinic.id).toBe(abc.clinic.id);
    // an owner passing another clinic's id when creating a role still creates it in their own clinic only
    const r = await abcOwner.post('/clinic/roles', { name: 'Tenant Check', permissions: [] });
    expect((await h.models.Role.findByPk(r.body.data.role.id)).clinicId).toBe(abc.clinic.id);
    const forged = await abcOwner.post('/clinic/roles', { name: 'Forged', permissions: [], clinicId: xyz.clinic.id });
    expect(forged.status).toBe(400);
  });

  test('a user with two memberships can select only authorised clinics, and permissions follow the selection', async () => {
    const amit = await h.createUser({ name: 'Dr. Amit', email: 'amit@test.com' });
    await h.addMember(abc.clinic, amit, 'doctor', { branches: [abc.branch] });
    await h.addMember(xyz.clinic, amit, 'clinic_manager', { branches: [xyz.branch] });
    const { c, res } = await h.loginAs('amit@test.com');
    expect(res.status).toBe(200);
    expect(res.body.data.requiresClinicSelection).toBe(true);
    expect(res.body.data.dashboardPath).toBe('/select-clinic');
    expect(res.body.data.activeClinic).toBeNull();
    expect(res.body.data.memberships.map((m) => m.clinicName).sort()).toEqual(['ABC Updated Clinic', 'XYZ Clinic']);
    // clinic APIs refuse until a clinic is chosen
    expect((await c.get('/clinic/employees')).body.code).toBe('CLINIC_NOT_SELECTED');

    const asDoc = await c.post('/auth/select-clinic', { clinicId: abc.clinic.id });
    expect(asDoc.status).toBe(200);
    expect(asDoc.body.data.activeMembership.roleSlug).toBe('doctor');
    expect((await c.get('/clinic/employees')).status).toBe(403); // doctor: no employees.view

    const asMgr = await c.post('/auth/select-clinic', { clinicId: xyz.clinic.id });
    expect(asMgr.body.data.activeMembership.roleSlug).toBe('clinic_manager');
    const list = await c.get('/clinic/employees');
    expect(list.status).toBe(200);
    expect(list.body.data.items.every((e) => !e.email.includes('abc'))).toBe(true);

    expect((await c.get('/auth/clinics')).body.data.memberships).toHaveLength(2);
    // suspended membership in one clinic removes it from the selectable list
    await h.models.ClinicMembership.update({ status: 'suspended' }, { where: { userId: amit.id, clinicId: abc.clinic.id } });
    expect((await c.post('/auth/select-clinic', { clinicId: abc.clinic.id })).status).toBe(403);
  });

  test('branch-level access is enforced', async () => {
    const second = await h.models.Branch.create({ clinicId: abc.clinic.id, name: 'North Branch', branchCode: 'NORTH' });
    const xyzBranch = xyz.branch;
    // reception has only the MAIN branch assignment and no branches.access_all, but needs branch permissions to see the routes
    const r = await abcOwner.post('/clinic/roles', { name: 'Branch Viewer', permissions: ['employees.view', 'branches.view'] });
    const u = await h.createUser({ email: 'bv.abc@test.com' });
    await h.addMember(abc.clinic, u, r.body.data.role.id, { branches: [abc.branch] });
    const bv = (await h.loginAs('bv.abc@test.com')).c;
    const own = await bv.get(`/clinic/branches/${abc.branch.id}/employees`);
    expect(own.status).toBe(200);
    const denied = await bv.get(`/clinic/branches/${second.id}/employees`);
    expect(denied.status).toBe(403);
    expect(denied.body.code).toBe('BRANCH_FORBIDDEN');
    expect((await bv.get(`/clinic/branches/${xyzBranch.id}/employees`)).status).toBe(404); // other tenant: indistinguishable from missing
    expect((await bv.get('/clinic/branches')).body.data.branches.map((b) => b.id)).toEqual([abc.branch.id]);
    // the owner (branches.access_all) sees every branch
    const all = await abcOwner.get('/clinic/branches');
    expect(all.body.data.branches.map((b) => b.id)).toEqual(expect.arrayContaining([abc.branch.id, second.id]));
    expect(all.body.data.branches.map((b) => b.id)).not.toContain(xyzBranch.id);
  });

  test('owner creates, reviews, edits, deactivates and reactivates a tenant-owned branch', async () => {
    const createBody = {
      name: 'East Branch', branchCode: 'east-01', city: 'Pune', country: 'India',
      workingHours: [{ dayOfWeek: 1, sessions: [{ startTime: '09:00', endTime: '12:00' }, { startTime: '13:00', endTime: '17:00' }] }],
      holidays: [{ date: '2027-01-26', name: 'Republic Day' }],
    };
    const created = await abcOwner.post('/clinic/branches', createBody);
    expect(created.status).toBe(201);
    const branch = created.body.data.branch;
    expect(branch.clinicId).toBe(abc.clinic.id);
    expect(branch.branchCode).toBe('EAST-01');

    const duplicate = await abcOwner.post('/clinic/branches', { ...createBody, name: 'Duplicate' });
    expect(duplicate.status).toBe(409);
    expect((await xyzOwner.get(`/clinic/branches/${branch.id}`)).status).toBe(404);

    const details = await abcOwner.get(`/clinic/branches/${branch.id}`);
    expect(details.status).toBe(200);
    expect(details.body.data.branch.workingHours.find((h) => h.dayOfWeek === 1).sessions).toHaveLength(2);
    expect(details.body.data.branch.holidays[0].name).toBe('Republic Day');

    expect((await abcOwner.patch(`/clinic/branches/${branch.id}`, { city: 'Mumbai' })).status).toBe(200);
    expect((await abcOwner.patch(`/clinic/branches/${branch.id}/status`, { status: 'inactive' })).status).toBe(200);
    expect((await abcOwner.get(`/clinic/branches/${branch.id}/employees`)).body.code).toBe('BRANCH_INACTIVE');
    expect((await abcOwner.patch(`/clinic/branches/${branch.id}/status`, { status: 'active' })).status).toBe(200);
    expect((await abcOwner.get(`/clinic/branches/${branch.id}/employees`)).status).toBe(200);
  });

  test('branch manager assignment gives explicit branch scope without changing role permissions', async () => {
    const roleRes = await abcOwner.post('/clinic/roles', { name: 'Limited Branch Manager', permissions: ['branches.view', 'employees.view', 'employees.update', 'patients.view'] });
    expect(roleRes.status).toBe(201);
    const manager = await h.createUser({ email: 'branch.manager.abc@test.com' });
    await h.addMember(abc.clinic, manager, roleRes.body.data.role.id);
    const branchRes = await abcOwner.post('/clinic/branches', {
      name: 'Manager Branch', branchCode: 'MGR', managerUserId: manager.id,
    });
    expect(branchRes.status).toBe(201);
    const targetRole = await abcOwner.post('/clinic/roles', { name: 'Restricted Employee', permissions: ['patients.view'] });
    const targetUser = await h.createUser({ email: 'restricted.employee.abc@test.com' });
    const targetMembership = await h.addMember(abc.clinic, targetUser, targetRole.body.data.role.id, { branches: [abc.branch, branchRes.body.data.branch] });
    const managerClient = (await h.loginAs('branch.manager.abc@test.com')).c;
    expect((await managerClient.get(`/clinic/branches/${branchRes.body.data.branch.id}`)).status).toBe(200);
    expect((await managerClient.get(`/clinic/branches/${abc.branch.id}`)).body.code).toBe('BRANCH_FORBIDDEN');
    const managerDashboard = await managerClient.get('/clinic/dashboard/overview');
    expect(managerDashboard.status).toBe(200);
    expect(managerDashboard.body.data.branchScope.branches.map((b) => b.id)).toEqual([branchRes.body.data.branch.id]);
    expect((await managerClient.get(`/clinic/dashboard/overview?branchId=${abc.branch.id}`)).status).toBe(403);
    expect(managerDashboard.body.data.metrics.activeDoctors).toMatchObject({ available: true, value: 0 });
    expect((await managerClient.get('/clinic/employees')).body.data.items.every((item) => item.branches.some((b) => b.id === branchRes.body.data.branch.id))).toBe(true);
    expect((await managerClient.get(`/clinic/employees/${targetMembership.id}`)).body.data.employee.branches.map((b) => b.id)).toEqual([branchRes.body.data.branch.id]);
    const updateAssignment = await managerClient.patch(`/clinic/employees/${targetMembership.id}`, { branchIds: [branchRes.body.data.branch.id] });
    expect(updateAssignment.status).toBe(200);
    expect(await h.models.UserBranch.count({ where: { userId: targetUser.id, clinicId: abc.clinic.id, branchId: abc.branch.id } })).toBe(1); // access outside manager scope was preserved
    expect((await managerClient.post('/clinic/branches', { name: 'No privilege', branchCode: 'NOP' })).status).toBe(403);
  });

  test('cannot assign branches of another clinic, or branches the actor cannot access', async () => {
    const nurse = await h.role('nurse');
    const res = await abcOwner.post('/clinic/employees', { name: 'N', email: 'n.cross@test.com', roleId: nurse.id, branchIds: [xyz.branch.id] });
    expect(res.status).toBe(400);
  });

  test('DB constraint: user_branches rejects a branch from another clinic and non-members', async () => {
    await expect(h.models.UserBranch.create({ userId: abc.doctor.id, clinicId: abc.clinic.id, branchId: xyz.branch.id })).rejects.toThrow();
    await expect(h.models.UserBranch.create({ userId: abc.doctor.id, clinicId: xyz.clinic.id, branchId: xyz.branch.id })).rejects.toThrow();
  });

  test('DB constraint: duplicate membership for the same user+clinic is impossible', async () => {
    await expect(h.addMember(abc.clinic, abc.doctor, 'nurse')).rejects.toThrow();
  });

  test('suspended clinic membership revokes access on the next request', async () => {
    const u = await h.createUser({ email: 'gone.abc@test.com' });
    const m = await h.addMember(abc.clinic, u, 'clinic_manager');
    const c = (await h.loginAs('gone.abc@test.com')).c;
    expect((await c.get('/clinic/employees')).status).toBe(200);
    await m.update({ status: 'suspended' });
    expect((await c.get('/clinic/employees')).body.code).toBe('MEMBERSHIP_INACTIVE');
  });

  test('Patient A cannot access Patient B and neither can use any clinic endpoint', async () => {
    const pr = await h.role('patient');
    const a = await h.createUser({ email: 'pa@test.com' });
    const b = await h.createUser({ email: 'pb@test.com' });
    for (const u of [a, b]) {
      // eslint-disable-next-line no-await-in-loop
      await h.models.UserPlatformRole.create({ userId: u.id, roleId: pr.id });
    }
    const pa = await h.loginAs('pa@test.com', h.PASSWORD, 'patient');
    const me = await pa.c.get('/auth/me');
    expect(me.body.data.user.email).toBe('pa@test.com');
    expect(JSON.stringify(me.body)).not.toContain('pb@test.com');
    for (const url of ['/clinic/employees', '/clinic/roles', '/clinic/branches', '/admin/clinics', '/super-admin/dashboard']) {
      // eslint-disable-next-line no-await-in-loop
      expect((await pa.c.get(url)).status).toBe(403);
    }
    expect((await pa.c.post('/auth/select-clinic', { clinicId: abc.clinic.id })).status).toBe(403);
  });

  test('anonymous requests to every protected route are refused', async () => {
    const anon = h.client();
    for (const url of ['/clinic/employees', '/clinic/roles', '/clinic/branches', '/admin/clinics', '/auth/me', '/auth/clinics', '/auth/permissions']) {
      // eslint-disable-next-line no-await-in-loop
      expect((await anon.get(url)).status).toBe(401);
    }
  });
});
