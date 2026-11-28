import { ShieldAlert } from 'lucide-react';
import StatusPage, { LinkButton } from './StatusPage';
import { useAuth } from '../../hooks/useAuth';
import { dashboardFor } from '../../utils/roleRedirect';

export default function Unauthorized() {
  const { auth } = useAuth();
  return (
    <StatusPage
      icon={ShieldAlert}
      tone="warn"
      title="You don't have access to this page"
      message="Your role doesn't include permission for this area. If you believe this is a mistake, contact your clinic administrator."
      actions={<LinkButton to={auth ? dashboardFor(auth) : '/login'}>{auth ? 'Go to my dashboard' : 'Log in'}</LinkButton>}
    />
  );
}
