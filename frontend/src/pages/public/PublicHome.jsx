import { useCallback, useEffect, useState } from 'react';
import { Activity, ArrowDown, ArrowRight, BadgeCheck, Bone, Brain, Eye, HeartPulse, MapPin, ScanFace, Search, ShieldPlus, Stethoscope } from 'lucide-react';
import { clinicService } from '../../services/clinicService';
import { errorMessage } from '../../services/api';
import Button from '../../components/common/Button';
import PublicHeader from '../../components/public/PublicHeader';
import HeroSearch from '../../components/public/HeroSearch';
import SpecialityCard from '../../components/public/SpecialityCard';
import ClinicCard from '../../components/public/ClinicCard';
import DoctorCard from '../../components/public/DoctorCard';
import PublicFooter from '../../components/public/PublicFooter';
import ClinicImage from '../../components/common/ClinicImage';

const steps = [
  { icon: Search, title: 'Discover clinics and doctors', detail: 'Search published clinic profiles by name, speciality or location.' },
  { icon: Activity, title: 'Compare your options', detail: 'Review clinic details, doctor qualifications and listed consultation fees.' },
  { icon: HeartPulse, title: 'Contact to arrange a visit', detail: 'Reach the clinic directly to confirm availability and book your visit.' },
];

function SectionHeading({ eyebrow, title, detail, action }) {
  return <div className="mb-7 flex flex-wrap items-end justify-between gap-4 sm:mb-9"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-[#087e8b]">{eyebrow}</p><h2 className="mt-2 text-2xl font-bold tracking-tight text-[#123b50] sm:text-3xl">{title}</h2>{detail && <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">{detail}</p>}</div>{action}</div>;
}

function CardSkeleton({ count = 3, doctor = false }) {
  return <div className={`grid gap-5 ${doctor ? 'md:grid-cols-2 xl:grid-cols-3' : 'md:grid-cols-2 xl:grid-cols-3'}`} aria-label="Loading directory" role="status">{Array.from({ length: count }, (_, i) => <div className="overflow-hidden rounded-3xl border border-slate-100 bg-white" key={i}><div className={`${doctor ? 'h-28' : 'aspect-[16/9]'} animate-pulse bg-slate-100`} /><div className="space-y-3 p-5"><div className="h-4 w-2/3 animate-pulse rounded bg-slate-100" /><div className="h-3 w-1/2 animate-pulse rounded bg-slate-100" /><div className="h-10 animate-pulse rounded-xl bg-slate-50" /></div></div>)}</div>;
}

function MedicalGlassBackdrop() {
  const organCards = [
    { Icon: HeartPulse, label: 'Heart', position: 'left-[4%] top-[18%]', tone: 'text-rose-500' },
    { Icon: ScanFace, label: 'Face', position: 'left-[40%] top-[12%]', tone: 'text-[#087e8b]' },
    { Icon: Brain, label: 'Brain', position: 'left-[33%] bottom-[12%]', tone: 'text-violet-500' },
    { Icon: Eye, label: 'Vision', position: 'right-[4%] top-[15%]', tone: 'text-sky-600' },
    { Icon: Bone, label: 'Bones', position: 'right-[8%] bottom-[10%]', tone: 'text-amber-600' },
  ];

  return <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_72%_48%,rgba(145,218,220,.28),transparent_43%),radial-gradient(ellipse_at_8%_82%,rgba(191,227,232,.34),transparent_35%)]" />
    <div className="absolute -left-24 top-12 h-72 w-72 rounded-full bg-white/60 blur-3xl" />
    <div className="absolute -right-16 bottom-0 h-80 w-80 rounded-full bg-[#92d5de]/20 blur-3xl" />
    {organCards.map(({ Icon, label, position, tone }) => <div key={label} className={`absolute ${position} hidden h-[76px] w-[76px] flex-col items-center justify-center gap-1.5 rounded-[1.35rem] border border-white/80 bg-white/45 text-center shadow-[0_18px_45px_-22px_rgba(18,59,80,.34)] backdrop-blur-md sm:flex ${label === 'Face' || label === 'Brain' ? 'opacity-50' : 'opacity-65'}`}>
      <Icon className={`h-7 w-7 ${tone}`} strokeWidth={1.5} />
      <span className="text-[9px] font-semibold tracking-wide text-[#315768]/75">{label}</span>
    </div>)}
  </div>;
}

function HeroArt({ clinic }) {
  return <div className="relative mx-auto aspect-[.95] w-full max-w-[430px] lg:ml-auto" aria-hidden="true">
    <div className="absolute inset-[6%] rounded-[3rem] bg-gradient-to-br from-white via-[#d8eff1] to-[#b7e1e4] shadow-[0_30px_80px_-40px_rgba(8,126,139,.45)]" />
    <div className="absolute left-[15%] top-[10%] h-[75%] w-[70%] overflow-hidden rounded-[2.35rem] border-[7px] border-white bg-white shadow-2xl shadow-[#123b50]/20">
      {clinic?.cover ? <ClinicImage src={clinic.cover} alt="" className="h-full w-full" imageClassName="h-full w-full object-cover" /> : <div className="grid h-full place-items-center bg-[radial-gradient(circle_at_30%_20%,#fff_0,#eaf5f7_45%,#cbe7e8_100%)]"><div className="relative grid h-44 w-44 place-items-center rounded-full bg-white/70 text-[#087e8b] shadow-inner"><div className="absolute inset-3 rounded-full border border-dashed border-[#91cdd1]" /><HeartPulse className="h-20 w-20" strokeWidth={1.4} /></div></div>}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#123b50]/95 via-[#123b50]/65 to-transparent p-5 pt-16 text-white"><div className="flex items-end gap-3">{clinic?.logo && <ClinicImage src={clinic.logo} alt="" className="h-11 w-11 shrink-0 rounded-xl border border-white/70 bg-white p-1" imageClassName="h-full w-full object-contain" />}<div className="min-w-0"><span className="text-[10px] font-bold uppercase tracking-[.16em] text-[#b9e6e5]">Clinic directory</span><strong className="block truncate text-base">{clinic?.name || 'Find care with confidence'}</strong><span className="block truncate text-xs text-white/75">{clinic?.city || clinic?.speciality || 'Explore care near you'}</span></div></div></div>
    </div>
    <div className="absolute right-[1%] top-[19%] rounded-2xl border border-white bg-white p-3.5 shadow-lg"><span className="grid h-9 w-9 place-items-center rounded-xl bg-[#e8f5f5] text-[#087e8b]"><Stethoscope className="h-5 w-5" /></span></div>
    <div className="absolute bottom-[14%] left-0 flex items-center gap-3 rounded-2xl border border-white bg-white px-4 py-3 shadow-lg"><span className="grid h-10 w-10 place-items-center rounded-xl bg-[#fdf2df] text-[#b8752d]"><MapPin className="h-5 w-5" /></span><span><strong className="block text-xs text-[#123b50]">Care near you</strong><span className="text-[11px] text-slate-500">Search by city</span></span></div>
    <div className="absolute bottom-[7%] right-[7%] grid h-12 w-12 place-items-center rounded-2xl bg-[#087e8b] text-white shadow-lg"><ShieldPlus className="h-6 w-6" /></div>
  </div>;
}

export default function PublicHome() {
  const [filters, setFilters] = useState({ query: '', city: '', speciality: '' });
  const [data, setData] = useState({ clinics: [], doctors: [], specialities: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedClinics, setExpandedClinics] = useState(false);
  const [expandedDoctors, setExpandedDoctors] = useState(false);

  const load = useCallback(async (nextFilters = filters) => {
    setLoading(true); setError('');
    try { const result = await clinicService.publicDiscovery(nextFilters); setData(result.data); }
    catch (e) { setError(errorMessage(e, 'The clinic directory could not be loaded. Please try again.')); }
    finally { setLoading(false); }
  }, [filters]);

  useEffect(() => { load(); }, [load]);

  const search = (next) => {
    const updated = { ...next, speciality: '' };
    setFilters(updated); setExpandedClinics(false); setExpandedDoctors(false);
    window.setTimeout(() => document.getElementById('clinics')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };
  const selectSpeciality = (speciality) => {
    const updated = { query: '', city: filters.city, speciality };
    setFilters(updated); setExpandedClinics(false); setExpandedDoctors(false);
    window.setTimeout(() => document.getElementById('clinics')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };
  const visibleClinics = expandedClinics ? data.clinics : data.clinics.slice(0, 6);
  const visibleDoctors = expandedDoctors ? data.doctors : data.doctors.slice(0, 6);
  const hasFilter = Boolean(filters.query || filters.city || filters.speciality);

  return <div className="min-h-screen bg-white text-slate-800">
    <PublicHeader />
    <main>
      <section id="home" className="relative isolate scroll-mt-24 overflow-hidden bg-[#eaf5f7]">
        <MedicalGlassBackdrop />
        <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-6 px-5 py-10 sm:px-8 sm:py-14 lg:grid-cols-[1.05fr_.95fr] lg:gap-4 lg:px-8 lg:py-16">
          <div className="relative z-10 py-3 lg:py-8">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white bg-white/70 px-3.5 py-2 text-xs font-semibold text-[#28616b]"><span className="h-2 w-2 rounded-full bg-[#39a9a3]" />A clearer way to find care</div>
            <h1 className="max-w-2xl text-[2.65rem] font-bold leading-[1.08] tracking-[-.04em] text-[#123b50] sm:text-5xl lg:text-[3.65rem]">Healthcare that starts with the <span className="text-[#087e8b]">right choice.</span></h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-[#58717d] sm:text-lg">Discover clinics, compare doctors and find the right care for your needs.</p>
            <div className="mt-8"><HeroSearch queryValue={filters.query} cityValue={filters.city} onSearch={search} /></div>
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#58717d]"><span className="inline-flex items-center gap-1.5"><BadgeCheck className="h-4 w-4 text-[#087e8b]" />Browse public clinic profiles</span><span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-[#087e8b]" />Search by location</span></div>
          </div>
          <div className="hidden lg:block"><HeroArt clinic={data.clinics[0]} /></div>
          <div className="mx-auto w-full max-w-sm lg:hidden"><HeroArt clinic={data.clinics[0]} /></div>
        </div>
      </section>

      <section id="specialities" className="scroll-mt-24 bg-white py-14 sm:py-20"><div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading eyebrow="Browse by speciality" title="Care for what matters to you" detail="Explore specialities listed by clinics in the public directory." />
        {loading && !data.specialities.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">{Array.from({ length: 6 }, (_, i) => <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-100" />)}</div> : data.specialities.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-6">{data.specialities.map((speciality, index) => <SpecialityCard key={speciality} name={speciality} index={index} onClick={() => selectSpeciality(speciality)} />)}</div> : <p className="rounded-2xl border border-dashed border-slate-200 p-6 text-sm text-slate-500">Specialities will appear here as clinics publish their profiles.</p>}
      </div></section>

      <section id="clinics" className="scroll-mt-24 bg-[#f7fafb] py-14 sm:py-20"><div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading eyebrow="Explore clinics" title={hasFilter ? 'Clinic results' : 'Find a clinic that fits'} detail={hasFilter ? 'Results come from active, published clinic profiles.' : 'Explore real clinic profiles, locations, specialities and listed consultation fees.'} action={hasFilter && <button className="text-sm font-semibold text-[#087e8b] hover:underline" onClick={() => search({ query: '', city: '' })}>Clear search</button>} />
        {error ? <div className="rounded-3xl border border-rose-100 bg-white p-8 text-center"><p className="font-semibold text-[#123b50]">We couldn’t load clinics</p><p className="mt-2 text-sm text-slate-500">{error}</p><Button className="mt-4" onClick={() => load()}>Try again</Button></div> : loading ? <CardSkeleton count={3} /> : data.clinics.length ? <><div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{visibleClinics.map((clinic) => <ClinicCard key={clinic.id} clinic={clinic} />)}</div>{data.clinics.length > 6 && <button className="mx-auto mt-7 block rounded-full border border-[#b9dfe2] px-5 py-2.5 text-sm font-semibold text-[#087e8b] hover:bg-white" onClick={() => setExpandedClinics(!expandedClinics)}>{expandedClinics ? 'Show fewer clinics' : `View all ${data.clinics.length} clinics`}</button>}</> : <div className="rounded-3xl border border-dashed border-slate-200 bg-white p-10 text-center"><Stethoscope className="mx-auto h-8 w-8 text-[#7db9bd]" /><h3 className="mt-3 font-semibold text-[#123b50]">{hasFilter ? 'No clinics match this search yet' : 'No published clinics yet'}</h3><p className="mt-2 text-sm text-slate-500">{hasFilter ? 'Try another clinic name, speciality or location.' : 'Published clinic profiles will appear here.'}</p></div>}
      </div></section>

      <section id="doctors" className="scroll-mt-24 bg-white py-14 sm:py-20"><div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading eyebrow="Doctors at published clinics" title="Meet doctors near you" detail="View profiles shared by doctors at published clinics. Contact each clinic directly about appointments." />
        {loading && !data.doctors.length ? <CardSkeleton count={3} doctor /> : data.doctors.length ? <><div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{visibleDoctors.map((doctor) => <DoctorCard key={`${doctor.clinic.slug}-${doctor.membershipId}`} doctor={doctor} />)}</div>{data.doctors.length > 6 && <button className="mx-auto mt-7 block rounded-full border border-[#b9dfe2] px-5 py-2.5 text-sm font-semibold text-[#087e8b] hover:bg-[#f7fafb]" onClick={() => setExpandedDoctors(!expandedDoctors)}>{expandedDoctors ? 'Show fewer doctors' : `View all ${data.doctors.length} doctors`}</button>}</> : <div className="rounded-3xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">Doctor profiles will appear here when published clinics add them.</div>}
      </div></section>

      <section id="how-it-works" className="scroll-mt-24 bg-[#f7fafb] py-14 sm:py-20"><div id="about" className="scroll-mt-24 mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading eyebrow="About ClinicSuite · Simple by design" title="A more confident first step" detail="ClinicSuite brings published clinic profiles and doctor information together so you can compare what is available and contact a clinic directly." />
        <div className="relative grid gap-4 md:grid-cols-3">{steps.map(({ icon: Icon, title, detail }, index) => <article key={title} className="relative rounded-3xl border border-slate-100 bg-white p-6 sm:p-7"><span className="absolute right-6 top-5 text-4xl font-bold tracking-tight text-[#e7f1f2]">0{index + 1}</span><span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#eaf5f7] text-[#087e8b]"><Icon className="h-6 w-6" /></span><h3 className="mt-5 text-lg font-bold text-[#123b50]">{title}</h3><p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">{detail}</p></article>)}</div>
      </div></section>

      <section id="for-clinics" className="scroll-mt-24 px-5 py-14 sm:px-8 sm:py-20"><div className="mx-auto max-w-7xl overflow-hidden rounded-[2rem] bg-[#123b50] px-6 py-9 text-white sm:px-10 sm:py-12 lg:px-14"><div className="grid items-center gap-8 lg:grid-cols-[1fr_auto]"><div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-[.18em] text-[#91d2d2]">For clinic owners</p><h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Grow your clinic with ClinicSuite.</h2><p className="mt-4 max-w-xl text-sm leading-6 text-slate-300 sm:text-base">Manage your clinic profile, doctors, team and branches in one clear workspace.</p><div className="mt-7 flex flex-wrap gap-3"><a href="/register/clinic" className="inline-flex items-center gap-2 rounded-xl bg-[#5bc1bd] px-5 py-3 text-sm font-bold text-[#123b50] transition hover:bg-[#79d1cb]">Register your clinic <ArrowRight className="h-4 w-4" /></a><a href="/login" className="inline-flex items-center rounded-xl border border-white/30 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10">Clinic login</a></div></div><div className="hidden h-44 w-44 place-items-center rounded-full border border-white/15 bg-white/5 text-[#97d9d7] lg:grid"><div className="grid h-28 w-28 place-items-center rounded-[2rem] bg-white/10"><HeartPulse className="h-16 w-16" strokeWidth={1.4} /></div></div></div></div></section>
    </main>
    <PublicFooter />
    <a href="#home" className="fixed bottom-5 right-5 grid h-11 w-11 place-items-center rounded-full bg-white text-[#087e8b] shadow-lg ring-1 ring-slate-200" aria-label="Back to top"><ArrowDown className="h-5 w-5 rotate-180" /></a>
  </div>;
}
