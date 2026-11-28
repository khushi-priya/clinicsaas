import { Building2, ChevronRight, MapPin } from 'lucide-react';

const statusStyle = { active: 'bg-emerald-50 text-emerald-700', pending: 'bg-amber-50 text-amber-700', suspended: 'bg-red-50 text-red-700' };

export default function ClinicSelector({ memberships, activeClinicId, onSelect, busyId }) {
  return (
    <ul className="space-y-3">
      {memberships.map((m) => {
        const selectable = m.status === 'active' && m.clinicStatus === 'active';
        return (
          <li key={m.id}>
            <button
              type="button"
              disabled={!selectable || busyId !== null && busyId !== undefined}
              onClick={() => onSelect(m.clinicId)}
              className={`flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition ${m.clinicId === activeClinicId ? 'border-primary-600 bg-primary-50' : 'border-slate-200 bg-white hover:border-primary-200 hover:bg-mist'} disabled:cursor-not-allowed disabled:opacity-60`}
            >
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-navy-800 text-white">
                {m.clinicLogoUrl ? <img src={m.clinicLogoUrl} alt="" className="h-12 w-12 rounded-xl object-cover" /> : <Building2 className="h-5 w-5" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-slate-900">{m.clinicName}</span>
                <span className="mt-0.5 block text-sm text-slate-500">{m.roleName}</span>
                {m.branches?.length > 0 && (
                  <span className="mt-1 flex flex-wrap items-center gap-1 text-xs text-slate-500">
                    <MapPin className="h-3 w-3" aria-hidden /> {m.branches.map((b) => b.name).join(', ')}
                  </span>
                )}
              </span>
              <span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${statusStyle[m.status] || 'bg-slate-100 text-slate-600'}`}>{m.status}</span>
              <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
