import { MapPin } from 'lucide-react';

export default function BranchAssignment({ branches, selected, onChange, disabled = false }) {
  if (!branches.length) return <p className="text-sm text-slate-500">No branches available.</p>;
  const set = new Set(selected);
  const toggle = (id) => { const n = new Set(set); if (n.has(id)) n.delete(id); else n.add(id); onChange([...n]); };
  return (
    <fieldset disabled={disabled} className="grid gap-2 sm:grid-cols-2">
      <legend className="label">Branch access</legend>
      {branches.filter((b) => b.status === 'active').map((b) => (
        <label key={b.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition ${set.has(b.id) ? 'border-primary-600 bg-primary-50' : 'border-slate-200 hover:bg-mist'}`}>
          <input type="checkbox" checked={set.has(b.id)} onChange={() => toggle(b.id)} className="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-200" />
          <span className="min-w-0"><span className="block truncate font-medium text-slate-800">{b.name}</span><span className="flex items-center gap-1 text-xs text-slate-500"><MapPin className="h-3 w-3" aria-hidden />{b.branchCode}</span></span>
        </label>
      ))}
    </fieldset>
  );
}
