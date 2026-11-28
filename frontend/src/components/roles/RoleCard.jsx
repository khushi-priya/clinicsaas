import { Link } from 'react-router-dom';
import { Copy, Lock, Pencil, Power, Trash2, Users } from 'lucide-react';
import Button from '../common/Button';
import PermissionGuard from '../common/PermissionGuard';

export default function RoleCard({ role, onDuplicate, onToggle, onDelete, busy }) {
  return (
    <article className={`card flex flex-col p-5 ${role.isActive ? '' : 'opacity-70'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link to={`/clinic/roles/${role.id}`} className="block truncate text-base font-semibold text-slate-900 hover:text-primary-700">{role.name}</Link>
          <p className="mt-1 line-clamp-2 min-h-[2.5rem] text-sm text-slate-500">{role.description || 'No description'}</p>
        </div>
        <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${role.isSystem ? 'bg-navy-800 text-white' : 'bg-primary-50 text-primary-700'}`}>
          {role.isSystem && <Lock className="h-3 w-3" aria-hidden />} {role.isSystem ? 'System' : 'Custom'}
        </span>
      </div>
      <dl className="mt-4 flex gap-6 text-sm">
        <div><dt className="text-xs text-slate-500">Permissions</dt><dd className="font-semibold text-slate-900">{role.permissionCount}</dd></div>
        <div><dt className="text-xs text-slate-500">Employees</dt><dd className="flex items-center gap-1 font-semibold text-slate-900"><Users className="h-3.5 w-3.5 text-slate-400" aria-hidden />{role.memberCount}</dd></div>
        <div><dt className="text-xs text-slate-500">Status</dt><dd className={`font-semibold ${role.isActive ? 'text-emerald-600' : 'text-slate-500'}`}>{role.isActive ? 'Active' : 'Inactive'}</dd></div>
      </dl>
      <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
        <Link to={`/clinic/roles/${role.id}`}><Button size="sm" variant="secondary">View</Button></Link>
        <PermissionGuard permission="roles.create"><Button size="sm" variant="secondary" icon={Copy} onClick={() => onDuplicate(role)} disabled={busy}>Duplicate</Button></PermissionGuard>
        {role.isEditable && (
          <PermissionGuard permission="roles.update">
            <Link to={`/clinic/roles/${role.id}/edit`}><Button size="sm" variant="secondary" icon={Pencil}>Edit</Button></Link>
            <Button size="sm" variant="secondary" icon={Power} onClick={() => onToggle(role)} disabled={busy}>{role.isActive ? 'Deactivate' : 'Activate'}</Button>
          </PermissionGuard>
        )}
        {role.isEditable && (
          <PermissionGuard permission="roles.delete"><Button size="sm" variant="ghost" icon={Trash2} className="text-red-600 hover:bg-red-50" onClick={() => onDelete(role)} disabled={busy}>Delete</Button></PermissionGuard>
        )}
      </div>
    </article>
  );
}
