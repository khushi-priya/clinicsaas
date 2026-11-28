# Clinic SaaS – Authentication & Access Management

React + Vite + JS (frontend) · Node + Express + Sequelize + MySQL (backend). Cookie sessions (MySQL store), CSRF, RBAC, multi-tenant.

## Setup
```bash
# 1. Backend
cd backend
cp .env.example .env        # fill DB_*, SESSION_SECRET, and all SUPER_ADMIN_* values
npm install
npm run migrate             # creates schema (no sync/alter)
npm run seed                # permissions, system roles, role templates
npm run seed:super-admin    # first super admin from .env
npm run dev                 # http://localhost:5000

# 2. Frontend (new terminal)
cd frontend
npm install
npm run dev                 # http://localhost:5173 (proxies /api to :5000)
```
Without SMTP/SMS configured, OTP codes and invitation links print in the backend console (dev only).

## Tests
```bash
# Backend: 84 tests (auth, MFA, password recovery, registration, invitations, roles, tenant isolation)
# needs a second database named clinic_saas_test
cd backend
DB_NAME=clinic_saas_test npx sequelize-cli db:migrate
npm test                    # set DB_PASSWORD / TEST_DB_NAME if yours differ

# Frontend unit tests (validators, permission helpers, redirects)
cd frontend && npm test

# Browser end-to-end (real UI against real servers; optional)
#   1. backend:  node src/server.js > /tmp/api.log      (OTPs/invite links are read from this log)
#   2. frontend: npm run dev -- --host 127.0.0.1
#   3. cd frontend && npm i -D playwright && npx playwright install chromium
#      ADMIN_EMAIL=... ADMIN_PASSWORD=... node e2e/run.cjs
```

API reference: [docs/API.md](docs/API.md)

## Login entries
`/login` clinic staff and Super Admin (database role determines destination) | `/patient/login` patients | `/register/clinic` | `/patient/register`

## Notes
- New clinics are pending until reviewed in `/super-admin/clinic-requests`; approved clinics can be suspended or reactivated from the Super Admin clinic views.
- Extra tables beyond the spec: `user_platform_roles` (super_admin/patient), `patient_profiles`.
- Optional TOTP two-factor for the super admin: enable at `/super-admin/security`.
- The Super Admin dashboard is at `/super-admin/dashboard`; requests, clinic status views, approval, rejection, suspension, and reactivation are available in its sidebar.
