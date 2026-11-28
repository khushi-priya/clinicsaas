import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Clock } from 'lucide-react';
import StatusPage, { LinkButton } from './StatusPage';
import { useAuth } from '../../hooks/useAuth';
import { LOGIN_PATH } from '../../utils/constants';

export default function SessionExpired() {
  const { clearFlags } = useAuth();
  const portal = useLocation().state?.portal || 'staff';
  useEffect(() => () => clearFlags(), [clearFlags]);
  return (
    <StatusPage
      icon={Clock}
      title="Your session has expired"
      message="For your security you were signed out. Please log in again to continue."
      actions={<LinkButton to={LOGIN_PATH[portal]}>Log in again</LinkButton>}
    />
  );
}
