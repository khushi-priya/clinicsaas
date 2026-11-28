import { Mail, RefreshCw, XCircle } from 'lucide-react';
import EmployeeStatusBadge from './EmployeeStatusBadge';
import Button from '../common/Button';
import PermissionGuard from '../common/PermissionGuard';

export default function InvitationStatus({ employee, onResend, onRevoke, busy }) {
  const inv = employee.invitation;
  if (!inv) return <p className="text-sm text-slate-500">No invitation on record.</p>;
  const canAct = employee.status === 'pending';
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Mail className="h-4 w-4 text-slate-400" aria-hidden />
        <EmployeeStatusBadge status={inv.status} />
        <span className="text-sm text-slate-500">{inv.status === 'pending' ? 'Expires' : 'Expired / closed'} {new Date(inv.expiresAt).toLocaleString()}</span>
      </div>
      {canAct && (
        <div className="flex flex-wrap gap-2">
          <PermissionGuard permission="employees.create"><Button size="sm" variant="secondary" icon={RefreshCw} onClick={onResend} disabled={busy}>Resend invitation</Button></PermissionGuard>
          <PermissionGuard permission="employees.delete"><Button size="sm" variant="ghost" icon={XCircle} className="text-red-600 hover:bg-red-50" onClick={onRevoke} disabled={busy}>Revoke</Button></PermissionGuard>
        </div>
      )}
    </div>
  );
}
