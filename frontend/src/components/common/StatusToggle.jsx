export default function StatusToggle({ active, onChange, disabled = false, label = 'status' }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={active}
      aria-label={`Set ${label} ${active ? 'inactive' : 'active'}`}
      disabled={disabled}
      onClick={onChange}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 disabled:cursor-wait disabled:opacity-50 ${active ? 'bg-emerald-600' : 'bg-slate-300'}`}
    >
      <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${active ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
  );
}
