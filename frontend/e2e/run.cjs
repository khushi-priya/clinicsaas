const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:5173';
const otpFromLog = () => { const t = fs.readFileSync(process.env.API_LOG || '/tmp/api.log', 'utf8'); const m = [...t.matchAll(/code to [^\n]* is (\d{6})/g)]; return m.length ? m[m.length - 1][1] : null; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const step = async (name, fn) => { try { await fn(); results.push(['PASS', name]); } catch (e) { results.push(['FAIL', name + ' -> ' + e.message.split('\n')[0]]); throw e; } };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const stamp = Date.now();
  const ownerEmail = `owner${stamp}@e2e.test`;
  const ownerPw = 'Own3r#Passw0rd';
  try {
    await step('anonymous visit redirects to /login', async () => { await page.goto(BASE + '/clinic/employees'); await page.waitForURL('**/login'); });
    await page.screenshot({ path: './e2e/shots/login.png' });

    await step('clinic registration step 1+2', async () => {
      await page.goto(BASE + '/register/clinic');
      const f = async (label, v) => page.getByLabel(label, { exact: false }).first().fill(v);
      await f('Clinic name', `E2E Clinic ${stamp}`); await f('Speciality', 'General');
      await f('Clinic email', `c${stamp}@e2e.test`); await f('Clinic mobile', '+9198' + String(stamp).slice(-8));
      await f('Postal code', '411001'); await f('Address', '1 Main St'); await f('City', 'Pune'); await f('State', 'MH'); await f('Country', 'India');
      await page.getByRole('button', { name: 'Continue' }).click();
      await page.getByLabel('Owner full name').fill('Dr E2E Owner');
      await page.getByLabel(/^Email/).fill(ownerEmail);
      await page.getByLabel(/^Mobile/).fill('+9197' + String(stamp).slice(-8));
      await page.getByLabel(/^Password/).fill(ownerPw);
      await page.getByLabel('Confirm password').fill(ownerPw);
      await page.getByRole('button', { name: 'Send verification code' }).click();
      await page.getByText('Email verification').waitFor();
    });
    await page.screenshot({ path: './e2e/shots/register-otp.png' });

    await step('OTP step verifies and completes registration (pending approval)', async () => {
      await sleep(500);
      const otp = otpFromLog(); if (!otp) throw new Error('no OTP in server log');
      await page.getByLabel('Digit 1').first().click();
      await page.keyboard.type(otp, { delay: 40 });
      await page.getByText('Email verified').waitFor();
      await page.getByRole('button', { name: 'Complete registration' }).click();
      await page.getByText('is registered').waitFor();
      await page.getByText('awaiting approval').waitFor();
    });

    await step('pending owner is refused at login with a clear message', async () => {
      await page.goto(BASE + '/login');
      await page.getByLabel('Email or mobile number').fill(ownerEmail);
      await page.getByLabel(/^Password/).fill(ownerPw);
      await page.getByRole('button', { name: 'Log in' }).click();
      await page.getByText('awaiting approval').waitFor();
    });

    await step('super admin logs in via /admin/login and approves the clinic', async () => {
      await page.goto(BASE + '/admin/login');
      await page.getByLabel(/^Email/).fill(process.env.ADMIN_EMAIL || 'admin@example.com');
      await page.getByLabel(/^Password/).fill(process.env.ADMIN_PASSWORD || 'ChangeMe#12345');
      await page.getByRole('button', { name: 'Log in' }).click();
      await page.waitForURL('**/admin/dashboard');
      await page.getByRole('link', { name: 'Clinics' }).click();
      const row = page.locator('tr', { hasText: `E2E Clinic ${stamp}` });
      await row.getByRole('button', { name: 'Approve' }).click();
      await page.getByText('is now active').waitFor();
    });
    await page.screenshot({ path: './e2e/shots/admin-clinics.png' });

    await step('log out (admin)', async () => { await page.getByRole('button', { name: 'Log out' }).first().click(); await page.waitForURL('**/admin/login'); });

    await step('clinic owner logs in and lands on /clinic/dashboard', async () => {
      await page.goto(BASE + '/login');
      await page.getByLabel('Email or mobile number').fill(ownerEmail);
      await page.getByLabel(/^Password/).fill(ownerPw);
      await page.getByRole('button', { name: 'Log in' }).click();
      await page.waitForURL('**/clinic/dashboard');
      await page.getByText('Placeholder dashboard').waitFor();
    });
    await page.screenshot({ path: './e2e/shots/owner-dashboard.png' });

    await step('owner cannot open the admin area', async () => {
      await page.goto(BASE + '/admin/clinics'); await page.waitForURL(/unauthorized|admin\/login/);
      await page.goto(BASE + '/clinic/dashboard'); await page.waitForURL('**/clinic/dashboard');
    });

    await step('owner creates a custom role with permissions via the matrix', async () => {
      await page.goto(BASE + '/clinic/roles/create');
      await page.getByLabel('Role name').fill('Front Desk Manager');
      await page.getByLabel('Patients: view').check();
      await page.getByLabel('Appointments: view').check();
      await page.getByRole('button', { name: 'Create role' }).click();
      await page.waitForURL(/\/clinic\/roles\/\d+$/);
      await page.getByText('patients.view').waitFor();
    });
    await page.screenshot({ path: './e2e/shots/role-details.png' });

    await step('role list shows system + custom roles', async () => {
      await page.goto(BASE + '/clinic/roles');
      await page.getByText('Front Desk Manager').first().waitFor();
      await page.getByText('Doctor').first().waitFor();
    });
    await page.screenshot({ path: './e2e/shots/roles.png', fullPage: true });

    await step('owner invites an employee; invitation link accepted in the UI; employee logs in', async () => {
      const empEmail = `nurse${stamp}@e2e.test`;
      await page.goto(BASE + '/clinic/employees/create');
      await page.getByLabel('Employee name').fill('Nina Nurse');
      await page.getByLabel(/^Role/).selectOption({ label: 'Nurse' });
      await page.getByLabel(/^Email/).fill(empEmail);
      await page.getByRole('button', { name: 'Send invitation' }).click();
      await page.waitForURL(/\/clinic\/employees\/\d+$/);
      await page.getByText('Nina Nurse').first().waitFor();
      await sleep(300);
      const log = fs.readFileSync(process.env.API_LOG || '/tmp/api.log', 'utf8');
      const link = [...log.matchAll(/(http:\/\/localhost:5173\/accept-invitation\?token=[a-f0-9]+)/g)].pop()[1];
      const ctx2 = await browser.newContext(); const p2 = await ctx2.newPage();
      await p2.goto(link.replace('localhost', '127.0.0.1'));
      await p2.getByText("You're invited as").waitFor();
      await p2.getByLabel('Create password').fill('Nurse#Passw0rd1');
      await p2.getByLabel('Confirm password').fill('Nurse#Passw0rd1');
      await p2.getByRole('button', { name: 'Activate my account' }).click();
      await p2.waitForURL('**/login');
      await p2.getByText('Your access to').waitFor();
      await p2.getByLabel('Email or mobile number').fill(empEmail);
      await p2.getByLabel(/^Password/).fill('Nurse#Passw0rd1');
      await p2.getByRole('button', { name: 'Log in' }).click();
      await p2.waitForURL('**/nurse/dashboard');
      // nurse has no roles.view / employees.view: menu hides them and direct URL bounces
      await p2.goto(BASE + '/clinic/roles'); await p2.waitForURL('**/unauthorized');
      await ctx2.close();
    });

    await step('mobile layout renders without horizontal scroll', async () => {
      const m = await browser.newPage({ viewport: { width: 375, height: 800 } });
      await m.goto(BASE + '/login');
      await m.screenshot({ path: './e2e/shots/login-mobile.png' });
      const overflow = await m.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      await m.close();
      if (overflow) throw new Error('horizontal overflow at 375px');
    });
  } catch (e) { /* recorded */ }
  console.log(results.map((r) => r.join('  ')).join('\n'));
  console.log('browser console/page errors:', errors.length ? errors.slice(0, 5) : 'none');
  await browser.close();
})();
