

import { useCallback, useEffect, useState } from 'react';
import { Activity, Banknote, Blocks, Building2, ChartNoAxesCombined, Clock3, CreditCard, FileText, LayoutDashboard, LifeBuoy, ShieldCheck, Tags, Users as UsersIcon, UserRoundCog, HeartPulse } from 'lucide-react';
import Shell from './Shell';
import { clinicService } from '../services/clinicService';

const baseNav = [
  { group: 'Overview' },
  {
    to: '/super-admin/dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    end: true,
  },
  { group: 'People & clinics' },
  {
    to: '/super-admin/clinic-requests',
    label: 'Clinic Management',
    icon: Clock3,
    badgeKey: 'pendingRequests',
  },
 
  { to: '/super-admin/categories', label: 'Clinic Categories', icon: Tags },
  { to: '/super-admin/users', label: 'Users', icon: UsersIcon },
  { to: '/super-admin/staff', label: 'Clinic Staff', icon: UserRoundCog },
  { to: '/super-admin/patients', label: 'Patients', icon: HeartPulse },
  { to: '/super-admin/branches', label: 'Branches', icon: Building2 },
  { group: 'Subscriptions & billing' },
  { to: '/super-admin/plans', label: 'Subscription plans', icon: CreditCard },
  { to: '/super-admin/subscriptions', label: 'Subscriptions', icon: FileText },
  { to: '/super-admin/modules', label: 'Platform modules', icon: Blocks },
  { to: '/super-admin/finance', label: 'Payments & invoices', icon: Banknote },
  { group: 'Operations' },
  { to: '/super-admin/reports', label: 'Reports & analytics', icon: ChartNoAxesCombined },
  { to: '/super-admin/support', label: 'Support', icon: LifeBuoy },
  { to: '/super-admin/audit-logs', label: 'Audit logs', icon: Activity },
  { group: 'Account' },
  { to: '/super-admin/security', label: 'Security (MFA)', icon: ShieldCheck },
];

export default function AdminLayout() {
  const [pending, setPending] = useState(0);

  const refresh = useCallback(() => {
    clinicService
      .superAdminDashboard()
      .then((r) => {
        setPending(r.data.stats.pendingRequests || 0);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    refresh();

    window.addEventListener('clinic-requests:updated', refresh);

    return () => {
      window.removeEventListener('clinic-requests:updated', refresh);
    };
  }, [refresh]);

  const nav = baseNav.map((item) =>
    item.badgeKey ? { ...item, badge: pending } : item
  );

  return (
    <Shell
      nav={nav}
      subtitle="Platform administration"
      badge="SaaS platform"
    />
  );
}
