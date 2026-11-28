import { ArrowUpRight, MapPin, Stethoscope, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import ClinicImage from '../common/ClinicImage';

const feeLabel = (amount, currency) => {
  if (amount == null) return null;
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency || 'INR', maximumFractionDigits: 0 }).format(amount); }
  catch (_) { return `${currency || ''} ${amount}`.trim(); }
};

export default function ClinicCard({ clinic }) {
  const fee = feeLabel(clinic.consultationFeeFrom, clinic.currency);
  return <article className="group overflow-hidden rounded-[1.4rem] border border-slate-200 bg-white shadow-[0_5px_22px_-16px_rgba(18,59,80,.4)] transition hover:-translate-y-1 hover:shadow-[0_18px_44px_-25px_rgba(18,59,80,.4)]">
    <Link to={`/clinic/${clinic.slug}`} className="relative block aspect-[16/9] overflow-hidden bg-[#eaf5f7]" aria-label={`View ${clinic.name}`}>
      {clinic.cover ? <ClinicImage src={clinic.cover} alt={`${clinic.name} clinic`} className="h-full w-full" imageClassName="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" /> : <div className="grid h-full place-items-center bg-[radial-gradient(circle_at_25%_25%,#fff_0,#eaf5f7_48%,#d8eef0_100%)]"><div className="text-center text-[#087e8b]"><Stethoscope className="mx-auto h-9 w-9" /><span className="mt-2 block max-w-64 px-4 text-sm font-semibold text-[#123b50]">{clinic.name}</span><span className="mt-1 block text-xs">Clinic profile</span></div></div>}
      <span className="absolute bottom-3 left-3 grid h-12 w-12 place-items-center overflow-hidden rounded-xl border border-white/80 bg-white shadow-md">{clinic.logo ? <ClinicImage src={clinic.logo} alt={`${clinic.name} logo`} className="h-full w-full" imageClassName="h-full w-full object-contain p-1" fallback={<span className="font-bold text-[#087e8b]">{clinic.name.slice(0, 1).toUpperCase()}</span>} /> : <span className="font-bold text-[#087e8b]">{clinic.name.slice(0, 1).toUpperCase()}</span>}</span>
      <span className="absolute right-3 top-3 rounded-full border border-white/70 bg-white/90 px-3 py-1 text-xs font-semibold text-[#123b50]">Published clinic</span>
    </Link>
    <div className="p-5">
      <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="truncate text-lg font-bold text-[#123b50]"><Link to={`/clinic/${clinic.slug}`} className="hover:text-[#087e8b]">{clinic.name}</Link></h3><p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500"><MapPin className="h-4 w-4 shrink-0 text-[#087e8b]" />{clinic.city || 'Location listed on profile'}</p></div><ArrowUpRight className="h-5 w-5 shrink-0 text-slate-300 transition group-hover:text-[#087e8b]" /></div>
      <div className="mt-4 flex min-h-7 flex-wrap gap-2">{clinic.specialities.slice(0, 3).map((item) => <span key={item} className="rounded-full bg-[#eff7f8] px-2.5 py-1 text-xs font-medium text-[#28616b]">{item}</span>)}</div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500"><span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4 text-[#087e8b]" />{clinic.doctorCount} {clinic.doctorCount === 1 ? 'doctor' : 'doctors'}</span>{fee && <span>Consultation from <strong className="text-[#123b50]">{fee}</strong></span>}</div>
      <Link to={`/clinic/${clinic.slug}`} className="mt-4 inline-flex w-full items-center justify-center rounded-xl border border-[#b9dfe2] py-2.5 text-sm font-semibold text-[#087e8b] transition hover:bg-[#eff8f8]">View clinic</Link>
    </div>
  </article>;
}
