import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Lock, Pencil, Sliders } from 'lucide-react';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import PermissionGuard from '../../components/common/PermissionGuard';
import { roleService } from '../../services/roleService';
import { errorMessage } from '../../services/api';
import { MODULE_LABELS } from '../../utils/constants';

export default function RoleDetails() {
  const { id } = useParams();
  const [role, setRole] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { roleService.get(id).then((r) => setRole(r.data.role)).catch((e) => setError(errorMessage(e))); }, [id]);

  if (error) return <ErrorMessage>{error}</ErrorMessage>;
  if (!role) return <LoadingSpinner />;

  const grouped = role.permissions.reduce((acc, p) => { (acc[p.module] = acc[p.module] || []).push(p); return acc; }, {});

  return (
    <div className="space-y-6">
      <Link to="/clinic/roles" className="text-sm text-primary-700 hover:underline">← All roles</Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold text-slate-900">{role.name}</h1>
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${role.isSystem ? 'bg-navy-800 text-white' : 'bg-primary-50 text-primary-700'}`}>{role.isSystem && <Lock className="h-3 w-3" />}{role.isSystem ? 'System' : 'Custom'}</span>
            {!role.isActive && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">Inactive</span>}
          </div>
          <p className="mt-1 text-sm text-slate-500">{role.description || 'No description'}</p>
          <p className="mt-2 text-sm text-slate-600">{role.memberCount} employee{role.memberCount === 1 ? '' : 's'} · {role.permissionCount} permission{role.permissionCount === 1 ? '' : 's'}</p>
        </div>
        <div className="flex gap-2">
          <PermissionGuard permission="roles.view"><Link to={`/clinic/roles/${role.id}/permissions`}><Button variant="secondary" icon={Sliders}>Permission matrix</Button></Link></PermissionGuard>
          {role.isEditable && <PermissionGuard permission="roles.update"><Link to={`/clinic/roles/${role.id}/edit`}><Button icon={Pencil}>Edit</Button></Link></PermissionGuard>}
        </div>
      </div>
      <div className="card divide-y divide-slate-100">
        {Object.keys(grouped).length === 0 && <p className="p-6 text-sm text-slate-500">This role has no permissions.</p>}
        {Object.entries(grouped).map(([module, perms]) => (
          <div key={module} className="grid gap-2 p-5 sm:grid-cols-[12rem_1fr]">
            <h2 className="text-sm font-semibold text-slate-800">{MODULE_LABELS[module] || module}</h2>
            <ul className="flex flex-wrap gap-2">{perms.map((p) => <li key={p.id} className="rounded-full bg-mist px-3 py-1 text-xs font-medium text-slate-700">{p.slug}</li>)}</ul>
          </div>
        ))}
      </div>
    </div>
  );
}
