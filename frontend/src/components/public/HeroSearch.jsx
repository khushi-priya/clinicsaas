import { useEffect, useState } from 'react';
import { MapPin, Search, Stethoscope } from 'lucide-react';

export default function HeroSearch({ onSearch, queryValue = '', cityValue = '' }) {
  const [query, setQuery] = useState(queryValue);
  const [city, setCity] = useState(cityValue);
  useEffect(() => setQuery(queryValue), [queryValue]);
  useEffect(() => setCity(cityValue), [cityValue]);
  const submit = (event) => {
    event.preventDefault();
    onSearch({ query: query.trim(), city: city.trim() });
  };
  return <form onSubmit={submit} className="grid gap-2 rounded-3xl border border-white bg-white p-2.5 shadow-[0_18px_60px_-28px_rgba(18,59,80,.32)] sm:grid-cols-[1.3fr_1fr_auto] sm:items-center">
    <label className="flex min-w-0 items-center gap-3 rounded-2xl px-3 py-3.5 focus-within:bg-slate-50"><Stethoscope className="h-5 w-5 shrink-0 text-[#087e8b]" /><span className="min-w-0 flex-1"><span className="sr-only">Doctor, clinic, or speciality</span><input name="query" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Doctor, clinic or speciality" className="w-full bg-transparent text-sm text-[#123b50] outline-none placeholder:text-slate-400" /></span></label>
    <label className="flex min-w-0 items-center gap-3 rounded-2xl border-t border-slate-100 px-3 py-3.5 focus-within:bg-slate-50 sm:border-l sm:border-t-0"><MapPin className="h-5 w-5 shrink-0 text-[#087e8b]" /><span className="min-w-0 flex-1"><span className="sr-only">City or location</span><input name="city" value={city} onChange={(event) => setCity(event.target.value)} placeholder="City or location" className="w-full bg-transparent text-sm text-[#123b50] outline-none placeholder:text-slate-400" /></span></label>
    <button type="submit" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#087e8b] px-6 text-sm font-semibold text-white transition hover:bg-[#066b76]"><Search className="h-4 w-4" />Find healthcare</button>
  </form>;
}
