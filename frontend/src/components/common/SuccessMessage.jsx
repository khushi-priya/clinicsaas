import { CheckCircle2 } from 'lucide-react';

export default function SuccessMessage({ children, className = '' }) {
  if (!children) return null;
  return (
    <div role="status" className={`flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-800 ${className}`}>
      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div>{children}</div>
    </div>
  );
}
