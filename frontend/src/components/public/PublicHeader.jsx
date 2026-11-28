import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { HeartPulse, Menu, X } from 'lucide-react';

const links = [
  ['Home', '#home'], ['Find Clinics', '#clinics'], ['Find Doctors', '#doctors'],
  ['Specialities', '#specialities'], ['For Clinics', '#for-clinics'],
];

export default function PublicHeader() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(() => window.location.hash || '#home');
  useEffect(() => {
    const syncHash = () => setActive(window.location.hash || '#home');
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);
  const nav = <>
    {links.map(([label, href]) => <a key={href} href={href} onClick={() => { setActive(href); setOpen(false); }} className={`rounded-full px-3 py-2 text-sm font-medium transition ${active === href ? 'bg-teal-50 text-[#087e8b]' : 'text-slate-600 hover:bg-slate-50 hover:text-[#123b50]'}`}>{label}</a>)}
  </>;
  return <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/95 backdrop-blur">
    <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
      <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label="ClinicSuite home">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#087e8b] text-white shadow-sm"><HeartPulse className="h-5 w-5" /></span>
        <span className="text-xl font-bold tracking-tight text-[#123b50]">Clinic<span className="text-[#087e8b]">Suite</span></span>
      </Link>
      <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">{nav}</nav>
      <div className="hidden items-center gap-2 md:flex">
        <Link to="/patient/login" className="rounded-full px-4 py-2.5 text-sm font-semibold text-[#123b50] hover:bg-slate-50">Patient Login</Link>
        <Link to="/register/clinic" className="rounded-full bg-[#087e8b] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#066b76]">Register your clinic</Link>
      </div>
      <button className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 text-[#123b50] md:hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'Close menu' : 'Open menu'}>{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
    </div>
    {open && <div className="border-t border-slate-100 bg-white px-4 py-4 md:hidden"><nav className="grid gap-1" aria-label="Mobile navigation">{nav}</nav><div className="mt-3 grid grid-cols-2 gap-2"><Link onClick={() => setOpen(false)} to="/patient/login" className="rounded-xl border border-slate-200 px-3 py-2.5 text-center text-sm font-semibold text-[#123b50]">Patient Login</Link><Link onClick={() => setOpen(false)} to="/register/clinic" className="rounded-xl bg-[#087e8b] px-3 py-2.5 text-center text-sm font-semibold text-white">Register Clinic</Link></div></div>}
  </header>;
}
