import { Link } from 'react-router-dom';
import AuthLayout from '../../layouts/AuthLayout';
import LoginForm from '../../components/auth/LoginForm';

export default function Login() {
  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Log in to your workspace."
      footer={<>New clinic? <Link to="/register/clinic" className="font-medium text-primary-700 hover:underline">Register your clinic</Link> · Patient? <Link to="/patient/login" className="font-medium text-primary-700 hover:underline">Patient login</Link></>}
    >
      <LoginForm portal="staff">
        <div className="text-right"><Link to="/forgot-password" className="text-sm font-medium text-primary-700 hover:underline">Forgot password?</Link></div>
      </LoginForm>
    </AuthLayout>
  );
}
