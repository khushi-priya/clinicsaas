import { Loader2 } from 'lucide-react';

export default function LoadingSpinner({ label = 'Loading…', fullScreen = false }) {
  return (
    <div className={`flex items-center justify-center gap-3 text-slate-500 ${fullScreen ? 'min-h-screen' : 'py-12'}`} role="status" aria-live="polite">
      <Loader2 className="h-5 w-5 animate-spin text-primary-600" aria-hidden />
      <span className="text-sm">{label}</span>
    </div>
  );
}
