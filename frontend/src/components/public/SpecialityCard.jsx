import { Activity, Bone, Brain, Eye, HeartPulse, Stethoscope, Baby, Sparkles } from 'lucide-react';

const iconFor = (name) => {
  const text = name.toLowerCase();
  if (/cardio|heart/.test(text)) return HeartPulse;
  if (/eye|ophthal/.test(text)) return Eye;
  if (/pediatr|child/.test(text)) return Baby;
  if (/ortho|bone/.test(text)) return Bone;
  if (/neuro|brain/.test(text)) return Brain;
  if (/physio|therapy/.test(text)) return Activity;
  if (/dermat|skin/.test(text)) return Sparkles;
  return Stethoscope;
};

export default function SpecialityCard({ name, onClick, index = 0 }) {
  const Icon = iconFor(name);
  const tones = ['bg-[#e9f6f6]', 'bg-[#eef4fb]', 'bg-[#f1f6f0]', 'bg-[#f5f3fb]'];
  return <button type="button" onClick={onClick} className="group flex min-h-[124px] flex-col items-start justify-between rounded-2xl border border-slate-100 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-teal-100 hover:shadow-md sm:p-5">
    <span className={`grid h-10 w-10 place-items-center rounded-xl ${tones[index % tones.length]} text-[#087e8b] transition group-hover:bg-[#087e8b] group-hover:text-white`}><Icon className="h-5 w-5" /></span>
    <span className="mt-4 text-sm font-semibold leading-snug text-[#123b50]">{name}</span>
  </button>;
}
