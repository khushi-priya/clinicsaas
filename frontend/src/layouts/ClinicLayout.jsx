import {
  Activity,
  Building2,
  Clock3,
  LayoutDashboard,
  Receipt,
  Settings2,
  ShieldCheck,
  Stethoscope,
  Users,
  Tags,
  Globe2,
  CalendarDays,
  ClipboardList,
  LifeBuoy,
  FlaskConical,
  TestTube2,
  ClipboardCheck,
  FileCheck2,
} from "lucide-react";
import Shell from "./Shell";
import { useActiveClinic } from "../hooks/useActiveClinic";
import { usePermissions } from "../hooks/usePermissions";
import { useAuth } from "../hooks/useAuth";
import { dashboardFor } from "../utils/roleRedirect";

export default function ClinicLayout() {
  const { activeClinic } = useActiveClinic();
  const { can } = usePermissions();
  const { auth } = useAuth();

  // Menu entries are derived from the server-provided permission list (cosmetic; the API enforces access).
  const nav = [
    { group: "Overview" },
    {
      to: dashboardFor(auth),
      label: "Dashboard",
      icon: LayoutDashboard,
      end: true,
    },
    // { group: "Help" },
    // { to: "/clinic/support", label: "Support", icon: LifeBuoy },
    ...(can("patients.view") || can("appointments.view") || can("queue.view")
      ? [{ group: "Care Operations" }]
      : []),
    ...(can("patients.view")
      ? [{ to: "/clinic/patients", label: "Patients", icon: Users }]
      : []),
    ...(can("appointments.view")
      ? [
          {
            to: "/clinic/appointments",
            label: "Appointments",
            icon: CalendarDays,
          },
        ]
      : []),
    ...(can("queue.view")
      ? [{ to: "/clinic/queue", label: "Waiting Queue", icon: ClipboardList }]
      : []),
    ...(can('lab.view') ? [{ group: 'Laboratory' }] : []),
    ...(can('lab.view') ? [{ to: '/lab/dashboard', label: 'Lab Dashboard', icon: FlaskConical }] : []),
    ...(can('lab.orders.view') ? [{ to: '/lab/orders', label: 'Test Orders', icon: ClipboardList }] : []),
    ...(can('lab.samples.view') ? [{ to: '/lab/samples', label: 'Sample Tracking', icon: TestTube2 }] : []),
    ...(can('lab.processing.update') ? [{ to: '/lab/processing', label: 'Test Processing', icon: Activity }] : []),
    ...(can('lab.results.view') ? [{ to: '/lab/results', label: 'Test Results', icon: ClipboardCheck }] : []),
    ...(can('lab.reports.view') ? [{ to: '/lab/reports', label: 'Lab Reports', icon: FileCheck2 }] : []),
    ...(can('lab.catalogue.view') ? [{ to: '/lab/catalogue', label: 'Test Catalogue', icon: Tags }] : []),
    ...(can("consultations.view")
      ? [{ to: "/clinic/consultations", label: "Consultations", icon: Stethoscope }]
      : []),
    ...(can("branches.view") || can("clinic.settings.view")
      ? [
          { group: "Clinic Administration" },
          ...(can("clinic.settings.view")
            ? [
                {
                  to: "/clinic/profile",
                  label: "Clinic Profile",
                  icon: Building2,
                },
              ]
            : []),
          ...(can("branches.view")
            ? [
                {
                  to: "/clinic/branches",
                  label: "Branch Management",
                  icon: Building2,
                },
              ]
            : []),
          ...(can("clinic.settings.view")
            ? [
                {
                  to: "/clinic/working-hours",
                  label: "Working Hours & Holidays",
                  icon: Clock3,
                },
                {
                  to: "/clinic/settings",
                  label: "Clinic Settings",
                  icon: Settings2,
                },
              ]
            : []),
        ]
      : []),
    ...(can("employees.view") || can("roles.view")
      ? [{ group: "People Management" }]
      : []),
    ...(can("employees.view")
      ? [{ to: "/clinic/employees", label: "Employees", icon: Users }]
      : []),
    ...(can("employees.view")
      ? [
          {
            to: "/clinic/doctors",
            label: "Doctor Management",
            icon: Stethoscope,
          },
        ]
      : []),
    ...(can("roles.view")
      ? [
          {
            to: "/clinic/roles",
            label: "Roles & permissions",
            icon: ShieldCheck,
          },
        ]
      : []),
    ...(can("services.view") || can("billing.view")
      ? [{ group: "Business Management" }]
      : []),
    ...(can("website.manage")
      ? [
          { group: "Website" },
          { to: "/clinic/website", label: "Website Management", icon: Globe2 },
        ]
      : []),
    ...(can("services.view")
      ? [{ to: "/clinic/services", label: "Services & Packages", icon: Tags }]
      : []),
    ...(can("billing.view")
      ? [
          {
            to: "/clinic/billing-settings",
            label: "Billing Configuration",
            icon: Receipt,
          },
        ]
      : []),
      { group: "Help" },
    { to: "/clinic/support", label: "Support", icon: LifeBuoy },
    
    ...(can("audit.view") ? [{ group: "Monitoring" }] : []),
    ...(can("audit.view")
      ? [{ to: "/clinic/audit-logs", label: "Audit Logs", icon: Activity }]
      : []),
  ];
  return (
    <Shell
      nav={nav}
      subtitle={activeClinic?.name}
      badge={activeClinic ? `${activeClinic.name} workspace` : ""}
    />
  );
}
