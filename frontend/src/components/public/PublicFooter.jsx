import { Link } from 'react-router-dom';
import { HeartPulse } from 'lucide-react';

export default function PublicFooter() {
  return <footer className="bg-[#123b50] text-white">
    <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
      <div><Link to="/" className="inline-flex items-center gap-2.5 text-xl font-bold"><span className="grid h-10 w-10 place-items-center rounded-xl bg-white/10"><HeartPulse className="h-5 w-5 text-teal-200" /></span>ClinicSuite</Link><p className="mt-4 max-w-sm text-sm leading-6 text-slate-300">A clearer way to discover clinics and doctors. Clinic information is provided by each clinic.</p></div>
      <div><h2 className="text-sm font-semibold">Explore care</h2><ul className="mt-4 space-y-3 text-sm text-slate-300"><li><a href="#clinics" className="hover:text-white">Find Clinics</a></li><li><a href="#doctors" className="hover:text-white">Find Doctors</a></li><li><a href="#specialities" className="hover:text-white">Specialities</a></li><li><a href="#how-it-works" className="hover:text-white">How it works</a></li></ul></div>
      <div><h2 className="text-sm font-semibold">For clinics</h2><ul className="mt-4 space-y-3 text-sm text-slate-300"><li><Link to="/register/clinic" className="hover:text-white">Register your clinic</Link></li><li><Link to="/login" className="hover:text-white">Clinic login</Link></li><li><a href="#for-clinics" className="hover:text-white">ClinicSuite for owners</a></li><li><Link to="/patient/login" className="hover:text-white">Patient login</Link></li></ul></div>
      <div><h2 className="text-sm font-semibold">Information</h2><ul className="mt-4 space-y-3 text-sm text-slate-300"><li><a href="#about" className="hover:text-white">About ClinicSuite</a></li><li><a href="#clinics" className="hover:text-white">Contact a clinic</a></li><li><Link to="/help" className="hover:text-white">Help</Link></li><li><Link to="/privacy" className="hover:text-white">Privacy notice</Link></li><li><Link to="/terms" className="hover:text-white">Terms of use</Link></li></ul></div>
    </div>
    <div className="border-t border-white/10"><div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-5 text-xs text-slate-400 sm:flex-row sm:justify-between sm:px-8"><span>© {new Date().getFullYear()} ClinicSuite</span><span>For emergencies, contact your local emergency service.</span></div></div>
  </footer>;
}
