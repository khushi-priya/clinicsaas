import { Activity, CalendarDays, Compass, FileText, LayoutDashboard, UserRound, Wallet } from 'lucide-react';
import Shell from './Shell';

const nav = [
  { group: 'My care' },
  { to: '/patient/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/patient/appointments', label: 'Appointments', icon: CalendarDays },
  { to: '/patient/medical-records', label: 'Medical records', icon: Activity },
  { to: '/patient/invoices', label: 'Invoices & payments', icon: Wallet },
  { group: 'Discover care' },
  { to: '/patient/clinics', label: 'Find clinics', icon: Compass },
  { to: '/patient/doctors', label: 'Find doctors', icon: FileText },
  { to: '/patient/book-appointment', label: 'Book appointment', icon: CalendarDays },
  { group: 'Account' },
  { to: '/patient/profile', label: 'My profile', icon: UserRound },
];

export default function PatientLayout() {
  return <Shell nav={nav} subtitle="Patient portal" badge="Patient portal" />;
}
