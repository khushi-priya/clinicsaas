import { Link, Navigate, useLocation } from 'react-router-dom';
import AuthLayout from '../../layouts/AuthLayout';
import ResetPasswordForm from '../../components/auth/ResetPasswordForm';

export default function ResetPassword() {
  const { state, pathname } = useLocation();
  const patient = pathname.startsWith('/patient');
  // The reset token is only ever held in memory (router state). Refreshing the page restarts the flow.
  if (!state?.resetToken) return <Navigate to={patient ? '/patient/forgot-password' : '/forgot-password'} replace />;
  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Choose a strong password you haven't used before."
      footer={<Link to={patient ? '/patient/login' : '/login'} className="font-medium text-primary-700 hover:underline">Cancel</Link>}
    >
      <ResetPasswordForm resetToken={state.resetToken} portal={patient ? 'patient' : 'staff'} />
    </AuthLayout>
  );
}
