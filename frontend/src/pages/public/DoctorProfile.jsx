import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Home, MapPin, Stethoscope } from 'lucide-react';
import Button from '../../components/common/Button';
import ClinicImage from '../../components/common/ClinicImage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { clinicService } from '../../services/clinicService';
import { errorMessage } from '../../services/api';

export default function DoctorProfile() {
  const { slug, membershipId } = useParams();
  const [doctor, setDoctor] = useState(null);
  const [clinic, setClinic] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    clinicService.publicWebsite(slug)
      .then((response) => {
        if (!active) return;
        const site = response.data;
        const selected = site.doctors?.find((item) => String(item.membershipId) === String(membershipId));
        if (!selected) { setError('This doctor profile is not available.'); return; }
        setClinic(site.clinic);
        setDoctor(selected);
      })
      .catch((e) => { if (active) setError(errorMessage(e, 'This doctor profile is not available.')); });
    return () => { active = false; };
  }, [slug, membershipId]);

  if (error) return <main className="grid min-h-screen place-items-center bg-[#F5F9FC] p-6"><section className="max-w-lg rounded-3xl bg-white p-8 text-center shadow-lg"><h1 className="text-xl font-semibold text-[#163753]">Doctor profile unavailable</h1><p className="mt-2 text-sm text-slate-600">{error}</p><Link className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#2879B9]" to={`/clinic/${slug}`}><ArrowLeft className="h-4 w-4"/>Return to clinic</Link></section></main>;
  if (!doctor || !clinic) return <main className="grid min-h-screen place-items-center bg-[#F5F9FC]"><LoadingSpinner/></main>;

  const bookingUrl = `/patient/book-appointment?clinic=${encodeURIComponent(slug)}&doctorMembershipId=${doctor.membershipId}`;
  return <main className="min-h-screen bg-[#F5F9FC] px-4 py-8 text-[#163753] sm:px-8 sm:py-12">
    <div className="mx-auto max-w-5xl">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-3"><Link to={`/clinic/${slug}`} className="inline-flex items-center gap-2 text-sm font-semibold text-[#365A78] hover:text-[#2879B9]"><ArrowLeft className="h-4 w-4"/>Back to {clinic.name}</Link><Link to="/" className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#365A78] hover:bg-slate-50"><Home className="h-4 w-4"/>ClinicSuite home</Link></header>
      <article className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-xl shadow-slate-900/5">
        <div className="grid md:grid-cols-[minmax(240px,0.8fr)_1.2fr]">
          <div className="min-h-72 bg-[#EAF3F9]">{doctor.image ? <ClinicImage src={doctor.image} alt={doctor.name} className="h-full min-h-72 w-full" imageClassName="h-full w-full object-cover"/> : <div className="grid h-full min-h-72 place-items-center"><span className="grid h-28 w-28 place-items-center rounded-[2rem] bg-white text-4xl font-bold text-[#2879B9] shadow">{doctor.name.slice(0,1).toUpperCase()}</span></div>}</div>
          <section className="p-6 sm:p-9">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.18em] text-[#2879B9]"><Stethoscope className="h-4 w-4"/>Doctor profile</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Dr. {doctor.name}</h1>
            <p className="mt-3 text-base text-slate-600">{doctor.qualifications || doctor.specialities?.join(', ') || 'Doctor'}</p>
            {doctor.experienceYears != null && <p className="mt-2 text-sm text-slate-500">{doctor.experienceYears} years of experience</p>}
            {doctor.specialities?.length > 0 && <div className="mt-5 flex flex-wrap gap-2">{doctor.specialities.map((item) => <span key={item} className="rounded-full bg-[#EAF3F9] px-3 py-1.5 text-xs font-medium text-[#365A78]">{item}</span>)}</div>}
            <div className="mt-6 border-t border-slate-100 pt-5"><h2 className="font-semibold">Clinic and locations</h2><p className="mt-2 text-sm text-slate-700">{clinic.name}</p><p className="mt-1 text-sm text-slate-500">{[clinic.address, clinic.city, clinic.state].filter(Boolean).join(', ')}</p><ul className="mt-3 space-y-2">{doctor.branches?.map((branch) => <li key={branch.id} className="flex items-start gap-2 text-sm text-slate-600"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#2879B9]"/><span>{branch.name}{branch.city ? ` · ${branch.city}` : ''}{Number(branch.consultationFee) > 0 ? ` · ${clinic.currency || 'INR'} ${branch.consultationFee}` : ''}</span></li>)}</ul></div>
            {doctor.biography && <div className="mt-6 border-t border-slate-100 pt-5"><h2 className="font-semibold">About the doctor</h2><p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-600">{doctor.biography}</p></div>}
            <Link to={bookingUrl} className="mt-7 inline-flex"><Button icon={CalendarDays}>Book appointment</Button></Link>
          </section>
        </div>
      </article>
    </div>
  </main>;
}
