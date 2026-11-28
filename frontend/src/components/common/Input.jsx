import { useId } from 'react';

function Wrapper({ id, label, error, hint, required, children }) {
  return (
    <div>
      {label && (
        <label htmlFor={id} className="label">
          {label}
          {required && <span className="text-red-500" aria-hidden> *</span>}
        </label>
      )}
      {children}
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

const aria = (id, error) => ({ 'aria-invalid': Boolean(error), 'aria-describedby': error ? `${id}-error` : undefined });

export default function Input({ label, error, hint, required, className = '', icon: Icon, ...rest }) {
  const id = useId();
  return (
    <Wrapper id={id} label={label} error={error} hint={hint} required={required}>
      <div className="relative">
        {Icon && <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />}
        <input id={id} required={required} className={`field ${Icon ? 'pl-10' : ''} ${error ? 'field-error' : ''} ${className}`} {...aria(id, error)} {...rest} />
      </div>
    </Wrapper>
  );
}

export function Select({ label, error, hint, required, options = [], placeholder, className = '', ...rest }) {
  const id = useId();
  return (
    <Wrapper id={id} label={label} error={error} hint={hint} required={required}>
      <select id={id} required={required} className={`field ${error ? 'field-error' : ''} ${className}`} {...aria(id, error)} {...rest}>
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Wrapper>
  );
}

export function Textarea({ label, error, hint, required, className = '', rows = 3, ...rest }) {
  const id = useId();
  return (
    <Wrapper id={id} label={label} error={error} hint={hint} required={required}>
      <textarea id={id} rows={rows} required={required} className={`field ${error ? 'field-error' : ''} ${className}`} {...aria(id, error)} {...rest} />
    </Wrapper>
  );
}
