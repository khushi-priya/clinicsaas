import { useMemo } from 'react';
import PermissionGroup, { actionOf, sortActions } from './PermissionGroup';

/**
 * Module x action permission matrix.
 * `modules` comes from GET /clinic/roles/permission-catalog (the server's catalog, never hard-coded here).
 */
export default function PermissionMatrix({ modules, selected, onChange, readOnly = false }) {
  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const actions = useMemo(() => {
    const all = new Set();
    modules.forEach((m) => m.permissions.forEach((p) => all.add(actionOf(p))));
    return sortActions([...all]);
  }, [modules]);

  const toggle = (slug) => {
    const next = new Set(selectedSet);
    if (next.has(slug)) next.delete(slug); else next.add(slug);
    onChange([...next]);
  };
  const toggleAll = (moduleName, on) => {
    const next = new Set(selectedSet);
    modules.find((m) => m.module === moduleName).permissions.filter((p) => p.grantable !== false).forEach((p) => (on ? next.add(p.slug) : next.delete(p.slug)));
    onChange([...next]);
  };
  const assignable = modules.flatMap((m) => m.permissions).filter((p) => p.grantable !== false).map((p) => p.slug);
  const allSelected = assignable.length > 0 && assignable.every((slug) => selectedSet.has(slug));
  const toggleRole = () => {
    const next = new Set(selectedSet);
    assignable.forEach((slug) => (allSelected ? next.delete(slug) : next.add(slug)));
    onChange([...next]);
  };

  return (
    <div className="space-y-2">
    {!readOnly && <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700"><input type="checkbox" checked={allSelected} disabled={!assignable.length} onChange={toggleRole} className="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-200" />Select all permissions you can assign</label>}
    <div className="overflow-x-auto rounded-2xl border border-slate-200">
      <table className="min-w-full bg-white">
        <caption className="sr-only">Permission matrix</caption>
        <thead className="bg-slate-50">
          <tr>
            <th scope="col" className="th">Module</th>
            {actions.map((a) => <th key={a} scope="col" className="px-3 py-3 text-center text-xs font-semibold capitalize text-slate-500">{a.replace(/[._]/g, ' ')}</th>)}
          </tr>
        </thead>
        <tbody>
          {modules.map((m) => (
            <PermissionGroup key={m.module} module={m.module} permissions={m.permissions} actions={actions} selected={selectedSet} onToggle={toggle} onToggleAll={toggleAll} readOnly={readOnly} />
          ))}
        </tbody>
      </table>
    </div>
    </div>
  );
}
