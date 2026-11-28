import { Link } from 'react-router-dom';
import AuthLayout from '../../layouts/AuthLayout';
import LoginForm from '../../components/auth/LoginForm';

export default function AdminLogin() {
  return (
    <AuthLayout title="Platform administration" subtitle="Authorised platform administrators only." footer={<Link to="/login" className="font-medium text-primary-700 hover:underline">Clinic staff login →</Link>}>
      <LoginForm portal="admin" identifierLabel="Email" placeholder="admin@yourcompany.com">
        <div className="text-right"><Link to="/forgot-password" className="text-sm font-medium text-primary-700 hover:underline">Forgot password?</Link></div>
      </LoginForm>
    </AuthLayout>
  );
}
