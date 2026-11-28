import { Construction } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';

/** Placeholder only - proves login, role redirect and permissions. Operational modules are NOT part of this build. */
export default function DashboardPlaceholder({ title }) {
  const { auth } = useAuth();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
        <p className="mt-1 text-sm text-slate-500">Signed in as {auth?.user?.name}{auth?.activeClinic ? ` · ${auth.activeClinic.name}` : ''}</p>
      </div>
      <div className="card flex items-start gap-4 border-dashed p-6">
        <Construction className="mt-0.5 h-6 w-6 shrink-0 text-amber-500" aria-hidden />
        <div>
          <p className="font-medium text-slate-900">Placeholder dashboard</p>
          <p className="mt-1 text-sm text-slate-600">This page only confirms that authentication and role-based redirects work. Clinical and operational modules are not implemented yet.</p>
        </div>
      </div>
      {auth?.permissions?.length > 0 && (
        <section className="card p-6">
          <h2 className="mb-3 text-sm font-semibold text-slate-800">Your permissions ({auth.permissions.length})</h2>
          <ul className="flex flex-wrap gap-2">{auth.permissions.map((p) => <li key={p} className="rounded-full bg-mist px-3 py-1 text-xs font-medium text-slate-700">{p}</li>)}</ul>
        </section>
      )}
    </div>
  );
}
