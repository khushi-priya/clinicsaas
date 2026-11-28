import { useEffect, useRef } from 'react';

/** Six single-digit boxes with paste support, auto-advance and backspace handling. */
export default function OTPInput({ value, onChange, length = 6, disabled = false, error = false, onComplete }) {
  const refs = useRef([]);
  const digits = Array.from({ length }, (_, i) => value[i] || '');

  useEffect(() => { refs.current[0]?.focus(); }, []);

  const update = (next) => {
    const v = next.replace(/\D/g, '').slice(0, length);
    onChange(v);
    if (v.length === length && onComplete) onComplete(v);
  };

  const onKeyDown = (i) => (e) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus();
    if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus();
    if (e.key === 'ArrowRight' && i < length - 1) refs.current[i + 1]?.focus();
  };

  const onInput = (i) => (e) => {
    const d = e.target.value.replace(/\D/g, '').slice(-1);
    const arr = [...digits];
    arr[i] = d;
    update(arr.join(''));
    if (d && i < length - 1) refs.current[i + 1]?.focus();
  };

  const onPaste = (e) => {
    e.preventDefault();
    const text = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, length);
    update(text);
    refs.current[Math.min(text.length, length - 1)]?.focus();
  };

  return (
    <div className="flex justify-center gap-2 sm:gap-3" role="group" aria-label="Verification code">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => { refs.current[i] = el; }}
          value={d}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          disabled={disabled}
          onChange={onInput(i)}
          onKeyDown={onKeyDown(i)}
          onPaste={onPaste}
          aria-label={`Digit ${i + 1}`}
          className={`h-12 w-10 rounded-xl border text-center text-lg font-semibold focus:outline-none focus:ring-2 sm:h-14 sm:w-12 ${error ? 'border-red-400 focus:ring-red-100' : 'border-slate-300 focus:border-primary-600 focus:ring-primary-200'}`}
        />
      ))}
    </div>
  );
}
