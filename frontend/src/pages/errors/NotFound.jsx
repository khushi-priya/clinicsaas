import { SearchX } from 'lucide-react';
import StatusPage, { LinkButton } from './StatusPage';

export default function NotFound() {
  return <StatusPage icon={SearchX} title="Page not found" message="The page you're looking for doesn't exist or has moved." actions={<LinkButton to="/login">Go home</LinkButton>} />;
}
