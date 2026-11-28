import { ArrowUpRight, BriefcaseMedical, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import ClinicImage from '../common/ClinicImage';

const feeLabel = (amount, currency) => {
  if (amount == null) return null;
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency || 'INR', maximumFractionDigits: 0 }).format(amount); }
  catch (_) { return `${currency || ''} ${amount}`.trim(); }
};

export default function DoctorCard({ doctor }) {
  const specialities = doctor.specialities?.length ? doctor.specialities : [];
  const fees = doctor.branches.map((branch) => Number(branch.consultationFee)).filter((fee) => Number.isFinite(fee) && fee > 0);
  const fee = fees.length ? feeLabel(Math.min(...fees), doctor.clinic.currency) : null;
  const initial = doctor.name?.slice(0, 1).toUpperCase() || 'D';
  return <article className="overflow-hidden rounded-[1.4rem] border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-1 hover:shadow-md">
    <div className="flex items-start gap-4">
      {doctor.image ? <ClinicImage src={doctor.image} alt={doctor.name} className="h-20 w-20 shrink-0 rounded-2xl" imageClassName="h-full w-full object-cover" fallback={<span className="text-2xl font-bold text-[#087e8b]">{initial}</span>} /> : <div className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-[#eaf5f7] text-2xl font-bold text-[#087e8b]">{initial}</div>}
      <div className="min-w-0 flex-1"><h3 className="text-base font-bold text-[#123b50]">{doctor.name}</h3><p className="mt-1 line-clamp-2 text-sm text-slate-500">{doctor.qualifications || specialities.join(' · ') || 'Doctor profile'}</p>{doctor.experienceYears != null && <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-slate-500"><BriefcaseMedical className="h-3.5 w-3.5 text-[#087e8b]" />{doctor.experienceYears} years of experience</p>}</div>
    </div>
    <div className="mt-4"><p className="text-sm font-semibold text-[#123b50]">{doctor.clinic.name}</p><p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500"><MapPin className="h-3.5 w-3.5 text-[#087e8b]" />{doctor.clinic.city || 'Location on clinic profile'}</p></div>
    <div className="mt-3 flex min-h-6 flex-wrap gap-2">{specialities.slice(0, 3).map((item) => <span key={item} className="rounded-full bg-[#eff7f8] px-2.5 py-1 text-xs font-medium text-[#28616b]">{item}</span>)}</div>
    <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-4">{fee ? <p className="text-xs text-slate-500">Consultation from <strong className="text-sm text-[#123b50]">{fee}</strong></p> : <span className="text-xs text-slate-400">Contact clinic for fees</span>}<Link to={`/clinic/${doctor.clinic.slug}/doctors/${doctor.membershipId}`} className="inline-flex items-center gap-1 text-sm font-semibold text-[#087e8b] hover:text-[#066b76]">Profile <ArrowUpRight className="h-4 w-4" /></Link></div>
    <div className="mt-3 grid grid-cols-2 gap-2"><Link to={`/clinic/${doctor.clinic.slug}/doctors/${doctor.membershipId}`} className="flex items-center justify-center rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">View profile</Link><Link to={`/patient/book-appointment?clinic=${encodeURIComponent(doctor.clinic.slug)}&doctorMembershipId=${doctor.membershipId}`} className="flex items-center justify-center rounded-xl bg-[#087e8b] py-2.5 text-sm font-semibold text-white transition hover:bg-[#066b76]">Book appointment</Link></div>
  </article>;
}
