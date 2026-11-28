import { useState } from 'react';
import { Search } from 'lucide-react';
import Button from '../common/Button';
import { clinicService } from '../../services/clinicService';
import { errorMessage } from '../../services/api';

export default function BusinessAddressLookup({ onSelect }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const search = async (event) => {
    event.preventDefault();
    if (query.trim().length < 3) return setError('Enter at least 3 characters to search.');
    setBusy(true); setError(''); setResults([]);
    try { const response = await clinicService.searchBusinessAddresses(query.trim()); setResults(response.data.results || []); }
    catch (e) { setError(errorMessage(e)); }
    finally { setBusy(false); }
  };

  return <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:col-span-2">
    <form className="flex flex-wrap gap-2" onSubmit={search}>
      <label className="sr-only" htmlFor="business-address-search">Search OpenStreetMap</label>
      <input id="business-address-search" className="field min-w-52 flex-1" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search clinic or branch address" maxLength={180} />
      <Button type="submit" variant="secondary" loading={busy} icon={Search}>Search address</Button>
    </form>
    <p className="text-xs text-slate-500">Search runs only when you submit. Use for clinic or branch addresses; do not enter patient addresses. © OpenStreetMap contributors</p>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {results.length > 0 && <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">{results.map((result, index) => <li key={`${result.latitude}-${result.longitude}-${index}`}><button type="button" onClick={() => { onSelect(result); setQuery(result.displayName); setResults([]); }} className="w-full p-3 text-left text-sm text-slate-700 hover:bg-slate-50">{result.displayName}<span className="mt-1 block text-xs font-medium text-primary-700">Use this address</span></button></li>)}</ul>}
    {!busy && !error && query.trim().length >= 3 && results.length === 0 && <p className="text-sm text-slate-500">No addresses found. You can enter the address manually.</p>}
  </div>;
}
