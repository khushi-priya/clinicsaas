// import { useState } from 'react';
// import { NavLink, Outlet, useNavigate } from 'react-router-dom';
// import { HeartPulse, KeyRound, LogOut, Menu, X, Repeat } from 'lucide-react';
// import { useAuth } from '../hooks/useAuth';
// import { useActiveClinic } from '../hooks/useActiveClinic';

// /** Shared responsive shell (navy sidebar + top bar) used by the admin, clinic and patient layouts. */
// export default function Shell({ nav, subtitle, badge }) {
//   const { auth, logout } = useAuth();
//   const { hasMultipleClinics } = useActiveClinic();
//   const navigate = useNavigate();
//   const [open, setOpen] = useState(false);

//   const onLogout = async () => {
//     const portal = auth?.portal;
//     await logout();
//     navigate(portal === 'admin' ? '/login' : portal === 'patient' ? '/patient/login' : '/login', { replace: true });
//   };

//   const links = (
//     <nav className="mt-6 space-y-1" aria-label="Main">
//       {nav.map((item, index) => item.group
//         ? <p key={`group-${item.group}-${index}`} className="mb-2 mt-5 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">{item.group}</p>
//         : <NavLink
//           key={item.to}
//           to={item.to}
//           end={item.end}
//           onClick={() => setOpen(false)}
//           className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? 'bg-primary-600 text-white' : 'text-slate-300 hover:bg-navy-700 hover:text-white'}`}
//         >
//           <item.icon className="h-4 w-4" aria-hidden /> <span className="flex-1">{item.label}</span>
//           {item.badge !== undefined && <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-xs font-semibold text-amber-200">{item.badge}</span>}
//         </NavLink>
//       )}
//     </nav>
//   );

//   const sidebar = (
//     <div className="flex h-full flex-col p-5">
//       <div className="flex items-center gap-2 text-lg font-semibold text-white">
//         <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary-600"><HeartPulse className="h-5 w-5" /></span> ClinicSuite
//       </div>
//       {subtitle && <p className="mt-5 truncate rounded-xl bg-navy-700 px-3 py-2 text-xs text-slate-200" title={subtitle}>{subtitle}</p>}
//       {links}
//       <div className="mt-auto space-y-1 pt-6">
//         {hasMultipleClinics && (
//           <NavLink to="/select-clinic" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-300 hover:bg-navy-700 hover:text-white"><Repeat className="h-4 w-4" /> Switch clinic</NavLink>
//         )}
//         <NavLink to="/change-password" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-300 hover:bg-navy-700 hover:text-white"><KeyRound className="h-4 w-4" /> Change password</NavLink>
//         <button type="button" onClick={onLogout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-300 hover:bg-navy-700 hover:text-white"><LogOut className="h-4 w-4" /> Log out</button>
//       </div>
//     </div>
//   );

//   return (
//     <div className="min-h-screen lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
//       <aside className="hidden bg-navy-900 lg:block">{sidebar}</aside>
//       {open && (
//         <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
//           <div className="absolute inset-0 bg-slate-900/50" onClick={() => setOpen(false)} />
//           <div className="relative h-full w-72 bg-navy-900">{sidebar}</div>
//         </div>
//       )}
//       <div className="min-w-0">
//         <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sm:px-8">
//           <button type="button" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setOpen((o) => !o)} aria-label="Toggle menu">
//             {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
//           </button>
//           <div className="hidden text-sm text-slate-500 lg:block">{badge}</div>
//           <div className="text-right">
//             <p className="text-sm font-medium text-slate-900">{auth?.user?.name}</p>
//             <p className="text-xs text-slate-500">{auth?.activeMembership?.roleName || (auth?.isSuperAdmin ? 'Super Admin' : auth?.isPatient ? 'Patient' : '')}</p>
//           </div>
//         </header>
//         <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8"><Outlet /></main>
//       </div>
//     </div>
//   );
// }


import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  HeartPulse,
  KeyRound,
  LogOut,
  Menu,
  X,
  Repeat,
} from 'lucide-react';

import { useAuth } from '../hooks/useAuth';
import { useActiveClinic } from '../hooks/useActiveClinic';

/** Shared responsive shell used by admin, clinic and patient layouts. */
export default function Shell({ nav, subtitle, badge }) {
  const { auth, logout } = useAuth();
  const { hasMultipleClinics } = useActiveClinic();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);

  const onLogout = async () => {
    const portal = auth?.portal;

    await logout();

    navigate(
      portal === 'admin'
        ? '/login'
        : portal === 'patient'
          ? '/patient/login'
          : '/login',
      { replace: true }
    );
  };

  const links = (
    <nav className="space-y-1" aria-label="Main">
      {nav.map((item, index) =>
        item.group ? (
          <p
            key={`group-${item.group}-${index}`}
            className="mb-2 mt-5 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500"
          >
            {item.group}
          </p>
        ) : (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                isActive
                  ? 'bg-primary-600 text-white'
                  : 'text-slate-300 hover:bg-navy-700 hover:text-white'
              }`
            }
          >
            <item.icon className="h-4 w-4" aria-hidden />
            <span className="min-w-0 flex-1">{item.label}</span>

            {item.badge !== undefined && (
              <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-xs font-semibold text-amber-200">
                {item.badge}
              </span>
            )}
          </NavLink>
        )
      )}
    </nav>
  );

  const sidebar = (
    <div className="flex h-full min-h-0 flex-col p-5">
      <div className="flex items-center gap-2 text-lg font-semibold text-white">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary-600">
          <HeartPulse className="h-5 w-5" />
        </span>
        ClinicSuite
      </div>

      {subtitle && (
        <p
          className="mt-5 truncate rounded-xl bg-navy-700 px-3 py-2 text-xs text-slate-200"
          title={subtitle}
        >
          {subtitle}
        </p>
      )}

      <div className="sidebar-scroll mt-5 min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
        {links}
      </div>

      <div className="mt-auto space-y-1 pt-6">
        {hasMultipleClinics && (
          <NavLink
            to="/select-clinic"
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-300 hover:bg-navy-700 hover:text-white"
          >
            <Repeat className="h-4 w-4" />
            Switch clinic
          </NavLink>
        )}

        <NavLink
          to="/change-password"
          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-300 hover:bg-navy-700 hover:text-white"
        >
          <KeyRound className="h-4 w-4" />
          Change password
        </NavLink>

        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-300 hover:bg-navy-700 hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          Log out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen w-full lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen min-w-0 overflow-hidden bg-navy-900 lg:block">
        {sidebar}
      </aside>

      {/* Mobile sidebar */}
      {open && (
        <div
          className="fixed inset-0 z-40 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="absolute inset-0 bg-slate-900/50"
            onClick={() => setOpen(false)}
          />

          <div className="relative h-dvh max-h-dvh w-72 overflow-hidden bg-navy-900">
            {sidebar}
          </div>
        </div>
      )}

      {/* Main application area */}
      <div className="min-w-0 w-full">
        {/* Top header */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 py-3 shadow-sm shadow-slate-900/[.02] backdrop-blur-xl sm:px-6">
          <button
            type="button"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            onClick={() => setOpen((current) => !current)}
            aria-label="Toggle menu"
          >
            {open ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>

          <div className="hidden text-sm text-slate-500 lg:block">
            {badge}
          </div>

          <div className="ml-auto text-right">
            <p className="text-sm font-medium text-slate-900">
              {auth?.user?.name}
            </p>

            <p className="text-xs text-slate-500">
              {auth?.activeMembership?.roleName ||
                (auth?.isSuperAdmin
                  ? 'Super Admin'
                  : auth?.isPatient
                    ? 'Patient'
                    : '')}
            </p>
          </div>
        </header>

        {/* Full-width page content: no centered max-width */}
        <main className="box-border min-h-[calc(100vh-57px)] w-full min-w-0 max-w-none bg-[#f4f7fa] px-4 py-6 sm:px-6 lg:px-7 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
