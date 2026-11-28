import { describe, expect, it } from 'vitest';
import { isEmail, isMobile, isIdentifier, isStrongPassword, passwordChecks } from '../utils/validators';
import { hasAll, hasAny, hasPermission, groupPermissions } from '../utils/permissionHelpers';
import { dashboardFor } from '../utils/roleRedirect';
import { mediaUrl } from '../services/api';

describe('validators', () => {
  it('validates email and mobile identifiers', () => {
    expect(isEmail('doctor@example.com')).toBe(true);
    expect(isEmail('doctor@')).toBe(false);
    expect(isMobile('9876543210')).toBe(true);
    expect(isMobile('+91 98765 43210')).toBe(false);
    expect(isMobile('98765432101')).toBe(false);
    expect(isMobile('12')).toBe(false);
    expect(isIdentifier('a@b.co')).toBe(true);
    expect(isIdentifier('nonsense')).toBe(false);
  });

  it('enforces the same password rules as the backend', () => {
    expect(isStrongPassword('Str0ng#Passw0rd')).toBe(true);
    for (const weak of ['sh0rt#A', 'alllowercase1#', 'ALLUPPERCASE1#', 'NoNumbers#here', 'NoSymbols1here']) {
      expect(isStrongPassword(weak)).toBe(false);
    }
    expect(passwordChecks('').every((c) => !c.ok)).toBe(true);
  });
});

describe('permission helpers', () => {
  const perms = ['roles.view', 'employees.view'];
  it('checks single, all and any', () => {
    expect(hasPermission(perms, 'roles.view')).toBe(true);
    expect(hasPermission(perms, 'roles.delete')).toBe(false);
    expect(hasPermission(undefined, 'roles.view')).toBe(false);
    expect(hasAll(perms, ['roles.view', 'employees.view'])).toBe(true);
    expect(hasAll(perms, ['roles.view', 'roles.delete'])).toBe(false);
    expect(hasAny(perms, ['roles.delete', 'employees.view'])).toBe(true);
    expect(hasAny(perms, ['x.y'])).toBe(false);
  });
  it('sorts permissions inside a module', () => {
    const out = groupPermissions([{ module: 'a', permissions: [{ slug: 'a.z' }, { slug: 'a.b' }] }]);
    expect(out[0].permissions.map((p) => p.slug)).toEqual(['a.b', 'a.z']);
  });
});

describe('role redirect', () => {
  it('prefers the server-provided dashboard path', () => {
    expect(dashboardFor({ dashboardPath: '/doctor/dashboard' })).toBe('/doctor/dashboard');
  });
  it('falls back sensibly', () => {
    expect(dashboardFor(null)).toBe('/login');
    expect(dashboardFor({ portal: 'admin' })).toBe('/super-admin/dashboard');
    expect(dashboardFor({ portal: 'patient' })).toBe('/patient/dashboard');
    expect(dashboardFor({ portal: 'staff', requiresClinicSelection: true })).toBe('/select-clinic');
    expect(dashboardFor({ portal: 'staff', activeMembership: { roleSlug: 'nurse' } })).toBe('/nurse/dashboard');
    expect(dashboardFor({ portal: 'staff', activeMembership: { roleSlug: 'my-custom-role' } })).toBe('/custom/dashboard');
    expect(dashboardFor({ portal: 'staff' })).toBe('/unauthorized');
  });
});

describe('clinic media URLs', () => {
  it('resolves backend-relative upload paths through the current origin proxy', () => {
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
    Object.defineProperty(globalThis, 'window', { configurable: true, value: { location: { origin: 'http://localhost:5173' } } });
    expect(mediaUrl('/uploads/clinics/3/logo/clinic.png')).toBe('http://localhost:5173/uploads/clinics/3/logo/clinic.png');
    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else delete globalThis.window;
  });
});
