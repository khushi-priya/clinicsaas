import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, ShieldCheck } from 'lucide-react';
import RoleCard from '../../components/roles/RoleCard';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import SuccessMessage from '../../components/common/SuccessMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import PermissionGuard from '../../components/common/PermissionGuard';
import { roleService } from '../../services/roleService';
import { errorMessage } from '../../services/api';

export default function RoleList() {
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try { setRoles((await roleService.list()).data.roles); setError(''); } catch (e) { setError(errorMessage(e)); } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const act = async (fn, okMessage) => {
    setBusy(true); setNotice(''); setError('');
    try { await fn(); setNotice(okMessage); await load(); } catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  };

  const system = roles.filter((r) => r.isSystem);
  const custom = roles.filter((r) => !r.isSystem);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Roles & permissions</h1>
          <p className="mt-1 text-sm text-slate-500">System roles are predefined templates. Create custom roles for anything else.</p>
        </div>
        <PermissionGuard permission="roles.create"><Link to="/clinic/roles/create"><Button icon={Plus}>Create role</Button></Link></PermissionGuard>
      </div>
      <ErrorMessage>{error}</ErrorMessage>
      <SuccessMessage>{notice}</SuccessMessage>
      {loading ? <LoadingSpinner /> : (
        <>
          <section>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Custom roles</h2>
            {custom.length === 0 ? (
              <div className="card grid place-items-center gap-2 p-10 text-center">
                <ShieldCheck className="h-8 w-8 text-slate-300" aria-hidden />
                <p className="font-medium text-slate-700">No custom roles yet</p>
                <p className="text-sm text-slate-500">Create one to fit the way your clinic works.</p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {custom.map((r) => (
                  <RoleCard key={r.id} role={r} busy={busy}
                    onDuplicate={(x) => act(() => roleService.duplicate(x.id), `Duplicated “${x.name}”`)}
                    onToggle={(x) => act(() => roleService.setStatus(x.id, !x.isActive), x.isActive ? 'Role deactivated' : 'Role activated')}
                    onDelete={(x) => window.confirm(`Delete the role “${x.name}”? This cannot be undone.`) && act(() => roleService.remove(x.id), 'Role deleted')} />
                ))}
              </div>
            )}
          </section>
          <section>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">System roles</h2>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {system.map((r) => <RoleCard key={r.id} role={r} busy={busy} onDuplicate={(x) => act(() => roleService.duplicate(x.id), `Created an editable copy of “${x.name}”`)} />)}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
