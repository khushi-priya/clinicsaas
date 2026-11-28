import { useEffect } from 'react';
import { Ban } from 'lucide-react';
import StatusPage, { LinkButton } from './StatusPage';
import { useAuth } from '../../hooks/useAuth';

export default function AccountSuspended() {
  const { clearFlags } = useAuth();
  useEffect(() => () => clearFlags(), [clearFlags]);
  return (
    <StatusPage
      icon={Ban}
      tone="danger"
      title="Account suspended"
      message="Your account has been suspended or deactivated. Please contact your clinic administrator or platform support to restore access."
      actions={<LinkButton to="/login" secondary>Back to login</LinkButton>}
    />
  );
}
