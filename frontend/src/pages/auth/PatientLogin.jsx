import { Link } from 'react-router-dom';
import AuthLayout from '../../layouts/AuthLayout';
import PatientLoginForm from '../../components/auth/PatientLoginForm';

export default function PatientLogin() {
  return (
    <AuthLayout
      title="Patient login"
      subtitle="Access your appointments and health information."
      footer={<>New here? <Link to="/patient/register" className="font-medium text-primary-700 hover:underline">Create a patient account</Link> · Clinic staff? <Link to="/login" className="font-medium text-primary-700 hover:underline">Staff login</Link></>}
    >
      <PatientLoginForm />
    </AuthLayout>
  );
}
