# API reference

Base URL: `/api/v1` · JSON in/out · cookie session (`clinic.sid`, HTTP-only) · CSRF header on state-changing calls.

## Conventions

**Success** `{ "success": true, "message": "...", "data": { ... } }`
**Error** `{ "success": false, "message": "...", "errors": [{ "field": "...", "message": "..." }], "code": "MACHINE_CODE" }`

| Status | Meaning |
|---|---|
| 400 | Validation failed / bad OTP / bad token (`VALIDATION_ERROR`, `OTP_INVALID`, `OTP_EXPIRED`, `WEAK_PASSWORD` …) |
| 401 | Not authenticated (`UNAUTHENTICATED`, `INVALID_CREDENTIALS`, `SESSION_EXPIRED`, `MFA_SESSION_EXPIRED`) |
| 403 | Authenticated but not allowed (`PERMISSION_DENIED`, `CLINIC_NOT_SELECTED`, `MEMBERSHIP_INACTIVE`, `PRIVILEGE_ESCALATION`, `CSRF_INVALID`, `ACCOUNT_SUSPENDED`, `PORTAL_NOT_ALLOWED` …) |
| 404 | Not found — also returned for resources of **another clinic** (no tenant probing) |
| 409 | Conflict (`EMAIL_TAKEN`, `ROLE_IN_USE`, `ALREADY_MEMBER` …) |
| 410 | Invitation used / revoked / expired |
| 429 | Rate limited, account locked (`ACCOUNT_LOCKED`) or OTP cooldown (`OTP_COOLDOWN`) |

All request bodies are validated with **strict** schemas: unknown fields (e.g. `role`, `clinicId`, `status`) are rejected with 400.

### CSRF
1. `POST /auth/refresh-csrf` → `{ data: { csrfToken } }` (also returned by login / select-clinic / me / change-password).
2. Send it as `X-CSRF-Token` on every `POST/PUT/PATCH/DELETE`. The token is bound to the server-side session and rotates with it.

### Tenant & permission model
The active clinic lives in the **server-side session**. It is re-validated against the database on every request. Clinic id, role and permissions are never read from the body, query or URL. Permissions below refer to the active clinic role.

---

## Authentication — `/auth`

| Method & path | Auth | Body | Notes |
|---|---|---|---|
| `POST /auth/refresh-csrf` | – | – | Bootstrap CSRF token |
| `POST /auth/login` | – | `{ identifier, password, portal? }` | `portal`: `staff` (default) · `admin` · `patient`. Email or mobile. Rotates session. Returns `user, portal, memberships, activeClinic, activeMembership, permissions, branchAccess, requiresClinicSelection, dashboardPath, csrfToken`. Super admin with MFA → `{ mfaRequired: true, csrfToken }` and **no session yet** |
| `POST /auth/mfa/verify` | pending login | `{ code }` | 6-digit TOTP; 5 wrong codes burn the challenge; codes cannot be replayed |
| `POST /auth/logout` | session | – | Destroys session |
| `GET /auth/me` | session | – | Current auth snapshot |
| `GET /auth/clinics` | session | – | Selectable memberships |
| `POST /auth/select-clinic` | session (staff) | `{ clinicId }` | Validated against DB; rotates session |
| `GET /auth/permissions` | session | – | Permission slugs + branch access for the active clinic |
| `POST /auth/change-password` | session | `{ currentPassword, newPassword, confirmPassword }` | Signs out all other devices |
| `POST /auth/forgot-password` | – | `{ identifier }` | Always the same generic message |
| `POST /auth/verify-reset-otp` | – | `{ identifier, otp }` | → `{ resetToken, expiresAt }` (single use) |
| `POST /auth/reset-password` | – | `{ resetToken, newPassword, confirmPassword }` | Invalidates every existing session |
| `POST /auth/send-otp` | see notes | `{ identifier, purpose }` | `purpose`: `registration` · `login` (patients; generic answer) · `email_verification` / `mobile_verification` (signed-in user's own contact) |
| `POST /auth/verify-otp` | – | `{ identifier, purpose, otp }` | `purpose`: `registration` (marks identifier verified) · `login` (patient OTP login → session) |
| `POST /auth/verify-email` / `verify-mobile` | session | `{ otp }` | Verifies own contact |
| `POST /auth/mfa/setup` | session, super admin | – | → `{ secret, otpauthUrl }` |
| `POST /auth/mfa/enable` | session, super admin | `{ code }` | Confirms enrolment |
| `POST /auth/mfa/disable` | session, super admin | `{ password, code }` | |

OTP rules: 6 digits, HMAC-hashed and bound to identifier + purpose, 5 min expiry, 5 attempts, 60 s resend cooldown, single use, a new OTP invalidates older ones.

## Registration — `/register`
| Method & path | Body | Notes |
|---|---|---|
| `POST /register/clinic` | `{ clinic: { name, speciality, email, mobile, address, city, state, country, postalCode }, owner: { name, email, mobile, password, confirmPassword } }` | Stores the pending registration in the session and sends the email OTP (and mobile OTP when `REQUIRE_MOBILE_VERIFICATION=true`) |
| `POST /register/clinic/complete` | – | After OTP verify (`/auth/verify-otp`, purpose `registration`). One transaction: clinic + owner + `clinic_owner` membership + main branch + audit. Clinic is `pending` unless `CLINIC_AUTO_APPROVE=true` |
| `POST /register/patient` | `{ name, mobile, email?, password, confirmPassword, dateOfBirth?, gender? }` | Sends OTP |
| `POST /register/patient/complete` | – | Creates user + patient profile + `patient` platform role, signs in |

## Invitations — `/invitations`
| Method & path | Auth | Body |
|---|---|---|
| `GET /invitations/verify/:token` | – | Returns clinic, role and **masked** contact; 404/410 for invalid, used, revoked, expired |
| `POST /invitations/accept` | – | `{ token, password, confirmPassword, name? }` — activates membership. Existing accounts must be logged in |

## Employees & branches — `/clinic`
| Method & path | Permission |
|---|---|
| `GET /clinic/dashboard/overview?branchId=` | Active clinic session; branch ID is checked against branch access. Each returned section is permission-aware; unsupported modules are marked unavailable |
| `GET/PATCH /clinic/profile` | `clinic.settings.view` / `clinic.settings.update`; profile fields are bound to the active clinic |
| `GET/PATCH /clinic/settings` | `clinic.settings.view` / `clinic.settings.update`; general time zone, currency, date and language preferences |
| `GET/PUT /clinic/working-hours` | `clinic.settings.view` / `clinic.settings.update`; clinic-wide hours and holiday/closure ranges |
| `GET /clinic/audit-logs?page&limit&action&from&to` | `audit.view`; read-only and tenant-scoped; branch-limited users only see logs tied directly to accessible branches |
| `GET /clinic/doctors?search&status&page&limit&branchId=` | `employees.view`; lists existing doctor-role memberships and their professional profiles within branch scope |
| `GET /clinic/doctors/:membershipId` | `employees.view`; employee membership ID must resolve to a doctor in this clinic |
| `PUT /clinic/doctors/:membershipId` | `employees.update`; updates the existing member's professional profile, branch assignments, fees and branch-specific schedules transactionally |
| `GET/PATCH /clinic/billing-settings?branchId=` | `billing.view` / `billing.update`; stores clinic defaults or an authorized branch override; does not create invoices or process payments |
| `GET /clinic/services?search&status&page&limit&branchId=` | `services.view`; clinic catalog, filtered to accessible branches |
| `POST /clinic/services`, `PATCH /clinic/services/:id` | `services.manage`; service profile and branch availability are tenant-validated and audited |
| `PATCH /clinic/services/:id/status` | `services.manage`; activate/deactivate without deleting the service |
| `GET /clinic/packages?search&status&page&limit&branchId=` | `services.view`; package catalog, filtered to accessible branches |
| `POST /clinic/packages`, `PATCH /clinic/packages/:id` | `services.manage`; included services must be active and available at every package branch |
| `GET /clinic/employees?status&roleId&search&page&limit` | `employees.view` |
| `POST /clinic/employees` `{ name, email?, mobile?, roleId, branchIds?, employmentType?, expiresInHours? }` | `employees.create`; returns the one-time `invitationUrl` and expiry for immediate sharing; only the SHA-256 token hash is persisted |
| `GET /clinic/employees/:id` | `employees.view` |
| `PATCH /clinic/employees/:id` `{ name?, roleId?, branchIds?, employmentType? }` | `employees.update` |
| `PATCH /clinic/employees/:id/status` `{ status: active\|suspended }` | `employees.update` |
| `POST /clinic/employees/:id/resend-invitation` | `employees.create`; revokes prior pending link and returns the replacement one-time URL and expiry |
| `POST /clinic/employees/:id/revoke-invitation` | `employees.delete` |
| `GET /clinic/branches` | `branches.view` (or employee create/update) — limited to the caller's branches |
| `GET /clinic/branches/manage?search&city&status&page&limit&sortBy&sortOrder` | `branches.view` + branch scope; returns assignment counts and manager |
| `POST /clinic/branches` `{ name, branchCode, branchType?, email?, phone?, address?, addressLine2?, postalCode?, city?, state?, country?, managerUserId?, workingHours?, holidays? }` | `branches.create`; clinic ID is resolved from the active session; branch + schedules + holidays + audit are transactional |
| `GET /clinic/branches/:branchId` | `branches.view` + branch access; profile, schedule, holidays, assignments, manager history and audit activity |
| `PATCH /clinic/branches/:branchId` | `branches.update` + branch access; updates profile, manager and/or schedules transactionally |
| `PATCH /clinic/branches/:branchId/status` `{ status: active|inactive }` | `branches.update` + branch access; preserves assignments and records an audit event |
| `GET /clinic/branches/:branchId/employees` | `employees.view` + branch access (403 `BRANCH_FORBIDDEN`) |

Rules enforced server-side: role must belong to the caller's clinic or be an assignable system role; the owner role and platform roles can never be assigned; the caller cannot grant permissions they do not hold; branch codes are unique per clinic; branch IDs are tenant-scoped; manager assignment requires an active same-clinic member with branch and employee view permissions; manager assignment grants explicit access only to that branch; the owner cannot be suspended; users cannot change their own role/status.

Branch working hours and holidays are persisted per branch. Schedule sessions are checked for valid ranges and overlap. This project has no appointment booking module or subscription entitlement model yet, so the branch API does not fabricate appointment statistics or impose plan limits.

The clinic dashboard overview uses active clinic memberships for employee and doctor-account counts and clinic audit rows for recent activity. It reports patient, appointment, revenue and subscription metrics as unavailable until those domain modules exist.

## Roles & permissions — `/clinic/roles`
| Method & path | Permission |
|---|---|
| `GET /clinic/roles` | `roles.view` (or employee create/update) |
| `GET /clinic/roles/permission-catalog` | `roles.view`/`create`/`update` — each permission carries `grantable` for the caller |
| `GET /clinic/roles/:id` | `roles.view` |
| `POST /clinic/roles` `{ name, description?, permissions[] }` | `roles.create` |
| `POST /clinic/roles/:id/duplicate` `{ name? }` | `roles.create` |
| `PATCH /clinic/roles/:id` `{ name?, description? }` | `roles.update` (custom roles only) |
| `PUT /clinic/roles/:id/permissions` `{ permissions[] }` | `roles.update` or `roles.assign_permissions` (custom roles only) |
| `PATCH /clinic/roles/:id/status` `{ isActive }` | `roles.update` |
| `DELETE /clinic/roles/:id` | `roles.delete` — 409 `ROLE_IN_USE` while employees/invitations reference it |

System roles are immutable templates (duplicate to customise). Names that collide with system roles (`super_admin`, `clinic_owner`, `lab-technician` …) are rejected. Platform permissions (`platform.*`) can never be put on a clinic role.

## Platform administration — `/super-admin` (Super Admin session only)

All these endpoints verify the session and the database-backed `super_admin` role. The clinics table stores approved clinics as `active`; this API displays that status as `approved`.

| Method & path | Body / query | Notes |
|---|---|---|
| `GET /super-admin/dashboard` | — | Database totals and recent pending requests |
| `GET /super-admin/clinic-requests?status=pending&search=&page=1&limit=20` | — | Status: pending, approved, rejected, all; defaults to pending |
| `GET /super-admin/clinic-requests/:id` | — | Clinic and administrator review details; credentials are excluded |
| `POST /super-admin/clinic-requests/:id/approve` | — | Pending requests only; activates clinic and owner transactionally |
| `POST /super-admin/clinic-requests/:id/reject` | `{ reason }` | Pending requests only; reason required; owner remains inactive |
| `GET /super-admin/clinics?status=all&search=&page=1&limit=20` | — | Status: all, pending, approved, rejected, suspended |
| `GET /super-admin/clinics/:id` | — | Clinic, administrator, and review history |
| `PATCH /super-admin/clinics/:id/suspend` | `{ reason }` | Approved clinics only; reason required |
| `PATCH /super-admin/clinics/:id/reactivate` | — | Suspended clinics only |

Clinic registration writes the pending approval request with the clinic, inactive owner, owner membership, main branch, and registration audit record in one transaction. The migration backfills existing pending clinics.

Legacy `/admin/clinics` reads remain available. The legacy clinic status endpoint uses the same transactional review and suspension logic.

## Legacy platform administration — `/admin`
| Method & path | Body |
|---|---|
| `GET /admin/clinics?status=` | — |
| `PATCH /admin/clinics/:id/status` | `{ status: active|suspended|rejected, reason? }` — rejection and suspension require a reason |
## Permission catalog (seeded)
`patients.*` · `appointments.*` · `consultations.*` · `prescriptions.*` · `billing.*` · `pharmacy.*` · `lab.*` · `employees.view|create|update|delete` · `roles.view|create|update|delete` · `reports.view|export` · `audit.view` · `services.view|manage` · `clinic.settings.view|update` · `branches.view|create|update|access_all` · `subscription.view|manage` · `platform.*` (super admin only). Appointment, clinic-patient, billing transactions, subscriptions, reports and notification preferences still have no domain modules.

## Clinic website and media

| Method & path | Permission / behavior |
|---|---|
| `GET /public/clinics/:slug` | Public clinic profile, only when the clinic is active and its website is published |
| `GET /clinic/media?purpose=` | `website.manage`, `clinic.settings.update`, or `employees.update`; tenant scoped |
| `GET /clinic/media/status` | `website.manage` or `clinic.settings.view`; reports missing variable names only |
| `POST /clinic/media` multipart fields `image`, `purpose` | Purpose-specific permission; JPG, PNG, WebP, maximum 5 MB |
| `DELETE /clinic/media/:id` | Asset must belong to the active tenant; purpose-specific permission checked again |
| `PATCH /clinic/website/publication` `{ published: boolean }` | `website.manage`; action is audited |
| `GET /clinic/website/readiness` | `website.manage`; lists required saved clinic fields and assets |
| `GET /clinic/website/preview` | `website.manage`; authenticated tenant preview, including unpublished content |

Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in the backend environment. Without these values uploads return `MEDIA_NOT_CONFIGURED`. Assets are uploaded into `clinics/{tenantId}/{purpose}`. Patient records and medical files are not handled by this public image service.

The permission catalog includes queue, payments, dispensing, inventory, vitals, lab order/report, expenses, doctor schedule, and website permissions. Subscription entitlements and the appointment booking, clinic patient, and billing transaction modules are not modeled yet. The public page uses saved tenant clinic, doctor, branch, service, and opening-hour data and does not invent appointment slots.

## Audit log events
`auth.login.success|failed|locked`, `auth.logout`, `auth.clinic.selected`, `auth.password.*`, `auth.otp.*`, `auth.mfa.*`, `clinic.registered`, `clinic.status.changed`, `patient.registered`, `employee.*`, `role.*`, `branch.*` — stored with user, clinic, IP, user agent and metadata (never secrets).
