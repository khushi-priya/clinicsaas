const styles = {
  active: 'bg-emerald-50 text-emerald-700',
  pending: 'bg-amber-50 text-amber-700',
  suspended: 'bg-red-50 text-red-700',
  removed: 'bg-slate-100 text-slate-500',
  expired: 'bg-slate-100 text-slate-600',
  accepted: 'bg-emerald-50 text-emerald-700',
  revoked: 'bg-slate-100 text-slate-500',
};
const labels = { pending: 'Invited', removed: 'Removed' };

export default function EmployeeStatusBadge({ status }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium capitalize ${styles[status] || 'bg-slate-100 text-slate-600'}`}>{labels[status] || status}</span>;
}
