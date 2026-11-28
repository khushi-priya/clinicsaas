import { Link } from 'react-router-dom';
import { HeartPulse, ShieldCheck } from 'lucide-react';

export default function AuthLayout({ title, subtitle, children, footer, wide = false }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-navy-900 p-10 text-white lg:flex">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary-600/30 blur-3xl" aria-hidden />
        <Link to="/" className="relative flex items-center gap-2 text-lg font-semibold">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary-600"><HeartPulse className="h-5 w-5" /></span>
          ClinicSuite
        </Link>
        <div className="relative max-w-md">
          <h2 className="text-3xl font-semibold leading-tight">One secure workspace for every clinic you run.</h2>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            Role-based access, per-clinic isolation and full audit trails — built in from the first login.
          </p>
        </div>
        <p className="relative flex items-center gap-2 text-xs text-slate-400"><ShieldCheck className="h-4 w-4" /> Sessions are protected with HTTP-only cookies and CSRF checks.</p>
      </aside>

      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className={`w-full ${wide ? 'max-w-2xl' : 'max-w-md'}`}>
          <Link to="/" className="mb-8 flex items-center gap-2 text-lg font-semibold text-navy-800 lg:hidden">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary-600 text-white"><HeartPulse className="h-5 w-5" /></span>
            ClinicSuite
          </Link>
          <div className="card p-6 sm:p-8">
            <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
            {subtitle && <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>}
            <div className="mt-6">{children}</div>
          </div>
          {footer && <div className="mt-5 text-center text-sm text-slate-600">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
