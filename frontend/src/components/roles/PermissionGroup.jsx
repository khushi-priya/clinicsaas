import { MODULE_LABELS } from '../../utils/constants';

const ACTION_ORDER = ['view', 'create', 'update', 'delete', 'cancel', 'export', 'manage', 'settings.view', 'settings.update', 'access_all'];

export const actionOf = (p) => p.slug.slice(p.module.length + 1);
export const sortActions = (actions) => [...actions].sort((a, b) => {
  const ia = ACTION_ORDER.indexOf(a); const ib = ACTION_ORDER.indexOf(b);
  return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b);
});
const pretty = (a) => a.replace(/[._]/g, ' ');

/** One matrix row: a module and a checkbox per action. Permissions the user cannot delegate are disabled. */
export default function PermissionGroup({ module, permissions, actions, selected, onToggle, onToggleAll, readOnly }) {
  const byAction = new Map(permissions.map((p) => [actionOf(p), p]));
  const editable = permissions.filter((p) => p.grantable !== false);
  const allOn = editable.length > 0 && editable.every((p) => selected.has(p.slug));
  const label = MODULE_LABELS[module] || module;

  return (
    <tr className="border-t border-slate-100 hover:bg-mist/60">
      <th scope="row" className="px-4 py-3 text-left text-sm font-medium text-slate-800">
        <div className="flex items-center gap-3">
          {!readOnly && (
            <input type="checkbox" checked={allOn} disabled={editable.length === 0} onChange={() => onToggleAll(module, !allOn)} aria-label={`Select all ${label} permissions`} className="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-200" />
          )}
          {label}
        </div>
      </th>
      {actions.map((action) => {
        const perm = byAction.get(action);
        return (
          <td key={action} className="px-3 py-3 text-center">
            {perm ? (
              <input
                type="checkbox"
                checked={selected.has(perm.slug)}
                disabled={readOnly || perm.grantable === false}
                onChange={() => onToggle(perm.slug)}
                title={perm.grantable === false ? "You can't grant a permission you don't hold" : perm.name}
                aria-label={`${label}: ${pretty(action)}`}
                className="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-200 disabled:opacity-40"
              />
            ) : <span className="text-slate-300" aria-hidden>—</span>}
          </td>
        );
      })}
    </tr>
  );
}
