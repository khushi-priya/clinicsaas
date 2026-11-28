import { useId, useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { passwordChecks } from '../../utils/validators';

export default function PasswordInput({ label = 'Password', error, hint, showStrength = false, required, value = '', className = '', ...rest }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const checks = showStrength ? passwordChecks(value) : [];
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
        {required && <span className="text-red-500" aria-hidden> *</span>}
      </label>
      <div className="relative">
        <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          required={required}
          className={`field pl-10 pr-11 ${error ? 'field-error' : ''} ${className}`}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          aria-label={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {showStrength && value && (
        <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs" aria-label="Password requirements">
          {checks.map((c) => (
            <li key={c.id} className={c.ok ? 'text-emerald-600' : 'text-slate-400'}>{c.ok ? '✓' : '○'} {c.label}</li>
          ))}
        </ul>
      )}
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
