import Input from './Input';
import { mobileDigits } from '../../utils/validators';

export default function MobileInput({ value, onChange, ...props }) {
  return <Input
    {...props}
    type="tel"
    inputMode="numeric"
    autoComplete={props.autoComplete || 'tel-national'}
    maxLength={10}
    pattern="[0-9]{10}"
    value={mobileDigits(value)}
    onChange={(event) => onChange(event.target.value.replace(/\D/g, '').slice(0, 10))}
    placeholder={props.placeholder || '10-digit mobile number'}
  />;
}
