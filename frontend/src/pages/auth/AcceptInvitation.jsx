import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Building2 } from 'lucide-react';
import AuthLayout from '../../layouts/AuthLayout';
import InvitationAcceptForm from '../../components/auth/InvitationAcceptForm';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { invitationService } from '../../services/invitationService';
import { errorMessage } from '../../services/api';

export default function AcceptInvitation() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [invitation, setInvitation] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) { setError('This invitation link is missing its token. Ask your clinic administrator to send the invitation again.'); setLoading(false); return; }
    invitationService.verify(token)
      .then((res) => setInvitation(res.data))
      .catch((err) => setError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, [token]);

  return (
    <AuthLayout
      title="Accept your invitation"
      subtitle="Set up your account to join your clinic team."
      footer={<Link to="/login" className="font-medium text-primary-700 hover:underline">Already activated? Log in</Link>}
    >
      {loading && <LoadingSpinner label="Checking invitation..." />}
      {!loading && error && <ErrorMessage>{error}</ErrorMessage>}
      {!loading && invitation && (
        <>
          <div className="mb-5 flex items-center gap-3 rounded-xl bg-primary-50 p-4">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-navy-800 text-white"><Building2 className="h-5 w-5" /></span>
            <div className="text-sm">
              <p className="font-semibold text-slate-900">{invitation.clinicName}</p>
              <p className="text-slate-600">{invitation.inviteeName}  |  invited as <strong>{invitation.roleName}</strong></p>
              <p className="text-slate-600">{invitation.email || invitation.mobile}</p>
            </div>
          </div>
          <InvitationAcceptForm token={token} invitation={invitation} />
        </>
      )}
    </AuthLayout>
  );
}
