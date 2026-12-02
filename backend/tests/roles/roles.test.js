'use strict';

const h = require('../helpers');

let t; let owner; let other;

beforeAll(async () => {
  await h.resetDb();
  // Restore the documented legacy Doctor matrix in the disposable test database before checking idempotent seeding.
  const doctor = await h.role('doctor');
  const extraPermissions = await h.models.Permission.findAll({ where: { slug: ['queue.view', 'consultations.update', 'doctor_schedule.view'] } });
  if (extraPermissions.length) await h.models.RolePermission.destroy({ where: { roleId: doctor.id, permissionId: extraPermissions.map((p) => p.id) } });
  await require('../../src/seeders/rolePermissionSeeder').seedRolePermissions();
  t = await h.createTenant('ABC Clinic', 'abc');
  other = await h.createTenant('XYZ Clinic', 'xyz');
  owner = (await h.loginAs('owner.abc@test.com')).c;
});

const perms = ['patients.view', 'patients.create', 'patients.update', 'appointments.view', 'appointments.create', 'appointments.update', 'billing.view', 'billing.create'];

describe('custom roles', () => {
  let roleId;

  test('system roles are listed and flagged non-editable', async () => {
    const res = await owner.get('/clinic/roles');
    expect(res.status).toBe(200);
    const slugs = res.body.data.roles.map((r) => r.slug);
    expect(slugs).toEqual(expect.arrayContaining(['clinic_owner', 'doctor', 'receptionist', 'nurse', 'pharmacist', 'lab_technician', 'accountant', 'clinic_manager', 'branch_manager']));
    expect(slugs).not.toContain('super_admin');
    expect(slugs).not.toContain('patient');
    expect(res.body.data.roles.filter((r) => r.isSystem).every((r) => r.isEditable === false)).toBe(true);
  });

  test('re-seeding adds core consultation and laboratory ordering permissions to existing Doctor roles', async () => {
    const doctor = await h.role('doctor');
    const slugs = (await h.models.Permission.findAll({ include: [{ model: h.models.Role, as: 'roles', where: { id: doctor.id }, through: { attributes: [] } }] })).map((p) => p.slug).sort();
    expect(slugs).toEqual([
      'appointments.update', 'appointments.view', 'consultations.create', 'consultations.finalize', 'consultations.update', 'consultations.view',
      'lab.catalogue.view', 'lab.orders.create', 'lab.orders.view', 'lab.reports.view', 'lab.view', 'medical_records.documents.preview', 'medical_records.documents.view', 'medical_records.history.view', 'patients.update', 'patients.view', 'pharmacy.view', 'prescriptions.create',
      'prescriptions.view', 'queue.view', 'reports.view',
    ]);
  });

  test('clinic owner defaults keep consultation oversight but exclude clinical record access and mutations', async () => {
    const role = await h.role('clinic_owner');
    const assigned = await h.models.Permission.findAll({ include: [{ model: h.models.Role, as: 'roles', where: { id: role.id }, through: { attributes: [] } }] });
    const slugs = assigned.map((permission) => permission.slug);
    expect(slugs).toContain('consultations.view');
    expect(slugs).toContain('appointments.view');
    for (const slug of ['consultations.create', 'consultations.update', 'consultations.finalize', 'medical_records.view', 'medical_records.history.view', 'prescriptions.create', 'vitals.create']) expect(slugs).not.toContain(slug);
  });

  test('create custom role with permissions (transaction) bound to the caller clinic', async () => {
    const res = await owner.post('/clinic/roles', { name: 'Front Desk Manager', description: 'Runs the desk', permissions: perms });
    expect(res.status).toBe(201);
    roleId = res.body.data.role.id;
    expect(res.body.data.role.permissionCount).toBe(perms.length);
    const row = await h.models.Role.findByPk(roleId);
    expect(row.clinicId).toBe(t.clinic.id);
    expect(row.roleType).toBe('custom');
    expect(row.isSystem).toBe(false);
  });

  test('clinicId / roleType / isSystem in the body are rejected (cannot target another clinic or make platform roles)', async () => {
    for (const extra of [{ clinicId: other.clinic.id }, { roleType: 'system' }, { isSystem: true }, { scope: 'platform' }]) {
      // eslint-disable-next-line no-await-in-loop
      const res = await owner.post('/clinic/roles', { name: `X${Math.random()}`, permissions: [], ...extra });
      expect(res.status).toBe(400);
    }
  });

  test('duplicate and reserved names are refused', async () => {
    expect((await owner.post('/clinic/roles', { name: 'front desk manager', permissions: [] })).status).toBe(409);
    expect((await owner.post('/clinic/roles', { name: 'Super Admin', permissions: [] })).status).toBe(409);
    expect((await owner.post('/clinic/roles', { name: 'Doctor', permissions: [] })).status).toBe(409);
    expect((await owner.post('/clinic/roles', { name: 'Clinic Owner', permissions: [] })).status).toBe(409);
    expect((await owner.post('/clinic/roles', { name: 'Lab_Technician', permissions: [] })).status).toBe(409);
  });

  test('assign and remove permissions', async () => {
    const add = await owner.put(`/clinic/roles/${roleId}/permissions`, { permissions: [...perms, 'reports.view'] });
    expect(add.status).toBe(200);
    expect(add.body.data.role.permissionCount).toBe(perms.length + 1);
    const remove = await owner.put(`/clinic/roles/${roleId}/permissions`, { permissions: ['patients.view'] });
    expect(remove.body.data.role.permissions.map((p) => p.slug)).toEqual(['patients.view']);
    const [logs] = await h.sequelize.query("SELECT id FROM audit_logs WHERE action = 'role.permissions.changed'");
    expect(logs.length).toBe(2);
  });

  test('invalid permissions are rejected: unknown, malformed, platform-level', async () => {
    for (const bad of [['not.a.permission'], ['platform.clinics.manage'], [123], ['patients.view', 'platform.roles.manage']]) {
      // eslint-disable-next-line no-await-in-loop
      const res = await owner.put(`/clinic/roles/${roleId}/permissions`, { permissions: bad });
      expect(res.status).toBe(400);
    }
    expect((await owner.post('/clinic/roles', { name: 'Bad Role', permissions: ['platform.clinics.manage'] })).status).toBe(400);
  });

  test('update, duplicate, deactivate', async () => {
    const upd = await owner.patch(`/clinic/roles/${roleId}`, { name: 'Front Desk Lead', description: 'new' });
    expect(upd.status).toBe(200);
    expect(upd.body.data.role.slug).toBe('front-desk-lead');
    const dup = await owner.post(`/clinic/roles/${roleId}/duplicate`, {});
    expect(dup.status).toBe(201);
    expect(dup.body.data.role.name).toBe('Copy of Front Desk Lead');
    expect((await owner.patch(`/clinic/roles/${dup.body.data.role.id}/status`, { isActive: false })).body.data.role.isActive).toBe(false);
    // duplicating a system role yields an editable custom copy
    const doctor = await h.role('doctor');
    const copy = await owner.post(`/clinic/roles/${doctor.id}/duplicate`, { name: 'Doctor Plus' });
    expect(copy.status).toBe(201);
    expect(copy.body.data.role.isEditable).toBe(true);
  });

  test('blank matrix cells are catalogued and selectable on a clinic-only system-role copy', async () => {
    const matrix = await owner.get('/clinic/roles/permission-catalog');
    const appointmentPermissions = matrix.body.data.modules.find((module) => module.module === 'appointments').permissions;
    expect(appointmentPermissions.find((permission) => permission.slug === 'appointments.delete')?.grantable).toBe(true);

    const accountant = await h.role('accountant');
    const copy = await owner.post(`/clinic/roles/${accountant.id}/duplicate`, { name: 'Appointment Administrator' });
    expect(copy.status).toBe(201);
    const saved = await owner.put(`/clinic/roles/${copy.body.data.role.id}/permissions`, { permissions: ['appointments.delete'] });
    expect(saved.status).toBe(200);
    expect(saved.body.data.role.permissions.map((permission) => permission.slug)).toEqual(['appointments.delete']);
    expect(await h.models.RolePermission.findOne({ where: { roleId: accountant.id, permissionId: appointmentPermissions.find((permission) => permission.slug === 'appointments.delete').id } })).toBeNull();
  });

  test('system roles cannot be edited or deleted by a clinic', async () => {
    const doctor = await h.role('doctor');
    expect((await owner.patch(`/clinic/roles/${doctor.id}`, { name: 'Hacked' })).status).toBe(403);
    expect((await owner.put(`/clinic/roles/${doctor.id}/permissions`, { permissions: ['patients.view'] })).status).toBe(403);
    expect((await owner.del(`/clinic/roles/${doctor.id}`)).status).toBe(403);
    expect((await owner.patch(`/clinic/roles/${doctor.id}/status`, { isActive: false })).status).toBe(403);
  });

  test('role in use cannot be deleted; unused role can', async () => {
    const e = await owner.post('/clinic/employees', { name: 'Desk Person', email: 'desk@test.com', roleId });
    expect(e.status).toBe(201);
    const blocked = await owner.del(`/clinic/roles/${roleId}`);
    expect(blocked.status).toBe(409);
    expect(blocked.body.code).toBe('ROLE_IN_USE');
    const tmp = await owner.post('/clinic/roles', { name: 'Temp Role', permissions: ['patients.view'] });
    expect((await owner.del(`/clinic/roles/${tmp.body.data.role.id}`)).status).toBe(200);
  });

  test('super_admin can never be assigned or created through clinic APIs', async () => {
    const sa = await h.role('super_admin');
    const res = await owner.post('/clinic/employees', { name: 'Evil', email: 'evil@test.com', roleId: sa.id });
    expect([400, 403]).toContain(res.status);
    expect((await owner.get(`/clinic/roles/${sa.id}`)).status).toBe(404);
    expect((await owner.patch(`/clinic/roles/${sa.id}`, { name: 'xx' })).status).toBe(404);
  });
});

describe('privilege escalation', () => {
  test('a user cannot grant permissions they do not hold', async () => {
    const mgr = await h.createUser({ email: 'mgr2.abc@test.com' });
    await h.addMember(t.clinic, mgr, 'clinic_manager');
    // manager only has roles.view, so cannot create roles at all
    const m = (await h.loginAs('mgr2.abc@test.com')).c;
    expect((await m.post('/clinic/roles', { name: 'Sneaky', permissions: ['patients.view'] })).status).toBe(403);

    // a delegated role-manager who holds roles.create + patients.view but not billing.update
    const delegated = await owner.post('/clinic/roles', { name: 'Role Delegate', permissions: ['roles.view', 'roles.create', 'roles.update', 'patients.view'] });
    const u = await h.createUser({ email: 'deleg.abc@test.com' });
    await h.addMember(t.clinic, u, delegated.body.data.role.id);
    const d = (await h.loginAs('deleg.abc@test.com')).c;
    const ok = await d.post('/clinic/roles', { name: 'Allowed Role', permissions: ['patients.view'] });
    expect(ok.status).toBe(201);
    const esc = await d.post('/clinic/roles', { name: 'Escalated Role', permissions: ['patients.view', 'billing.update'] });
    expect(esc.status).toBe(403);
    expect(esc.body.code).toBe('PRIVILEGE_ESCALATION');
    // cannot widen an existing role either
    const widen = await d.put(`/clinic/roles/${ok.body.data.role.id}/permissions`, { permissions: ['patients.view', 'roles.delete'] });
    expect(widen.status).toBe(403);
    // cannot edit a role that is above their own authority
    const own = await owner.post('/clinic/roles', { name: 'Billing Boss', permissions: ['billing.update'] });
    expect((await d.put(`/clinic/roles/${own.body.data.role.id}/permissions`, { permissions: [] })).status).toBe(403);
  });

  test('role changes take effect immediately on live sessions', async () => {
    const r = await owner.post('/clinic/roles', { name: 'Live Role', permissions: ['employees.view'] });
    const u = await h.createUser({ email: 'live.abc@test.com' });
    await h.addMember(t.clinic, u, r.body.data.role.id);
    const live = (await h.loginAs('live.abc@test.com')).c;
    expect((await live.get('/clinic/employees')).status).toBe(200);
    await owner.put(`/clinic/roles/${r.body.data.role.id}/permissions`, { permissions: ['patients.view'] });
    expect((await live.get('/clinic/employees')).status).toBe(403);
    await owner.patch(`/clinic/roles/${r.body.data.role.id}/status`, { isActive: false });
    expect((await live.get('/clinic/employees')).status).toBe(403);
  });
});
