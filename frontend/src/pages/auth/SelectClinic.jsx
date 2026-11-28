import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import AuthLayout from '../../layouts/AuthLayout';
import ClinicSelector from '../../components/auth/ClinicSelector';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import Button from '../../components/common/Button';
import { useAuth } from '../../hooks/useAuth';
import { errorMessage } from '../../services/api';
import { dashboardFor } from '../../utils/roleRedirect';

export default function SelectClinic() {
  const { auth, loading, selectClinic, logout } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');

  // Exactly one eligible clinic: select it automatically.
  useEffect(() => {
    if (auth?.portal === 'staff' && !auth.activeClinic && auth.memberships?.length === 1) {
      pick(auth.memberships[0].clinicId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth]);

  async function pick(clinicId) {
    setBusy(clinicId); setError('');
    try {
      const data = await selectClinic(clinicId);
      navigate(dashboardFor(data), { replace: true });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(null);
    }
  }

  if (loading) return <LoadingSpinner fullScreen />;
  if (!auth) return <Navigate to="/login" replace />;
  if (auth.portal !== 'staff') return <Navigate to="/unauthorized" replace />;

  return (
    <AuthLayout
      wide
      title="Choose a clinic"
      subtitle="You have access to more than one clinic. Pick the one you want to work in."
      footer={<Button variant="ghost" onClick={async () => { await logout(); navigate('/login', { replace: true }); }}>Log out</Button>}
    >
      <ErrorMessage className="mb-4">{error}</ErrorMessage>
      {auth.memberships.length === 0
        ? <p className="text-sm text-slate-600">No active clinic access is available for this account.</p>
        : <ClinicSelector memberships={auth.memberships} activeClinicId={auth.activeClinic?.id} onSelect={pick} busyId={busy} />}
    </AuthLayout>
  );
}
