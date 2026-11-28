import { Link, useLocation } from 'react-router-dom';
import AuthLayout from '../../layouts/AuthLayout';
import ForgotPasswordForm from '../../components/auth/ForgotPasswordForm';

export default function ForgotPassword() {
  const patient = useLocation().pathname.startsWith('/patient');
  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="Enter your email or mobile number and we'll send a verification code if an account exists."
      footer={<Link to={patient ? '/patient/login' : '/login'} className="font-medium text-primary-700 hover:underline">← Back to login</Link>}
    >
      <ForgotPasswordForm portal={patient ? 'patient' : 'staff'} />
    </AuthLayout>
  );
}
