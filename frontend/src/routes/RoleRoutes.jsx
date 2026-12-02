import { Route } from "react-router-dom";
import ProtectedRoute from "../components/common/ProtectedRoute";
import ClinicLayout from "../layouts/ClinicLayout";
import ClinicDashboard from "../pages/clinic/ClinicDashboard";
import EmployeeDashboard from "../pages/dashboards/EmployeeDashboard";
import DoctorWorkspace from "../pages/dashboards/DoctorWorkspace";
import DoctorConsultations from "../pages/dashboards/DoctorConsultations";
import DoctorPrescriptions from "../pages/dashboards/DoctorPrescriptions";
import NurseWorkspace from "../pages/dashboards/NurseWorkspace";
import NurseTriageVitals from "../pages/dashboards/NurseTriageVitals";
import NurseWaitingQueue from "../pages/dashboards/NurseWaitingQueue";
import ReceptionWorkspace from "../pages/dashboards/ReceptionWorkspace";
import RoleList from "../pages/clinic/RoleList";
import CreateRole from "../pages/clinic/CreateRole";
import EditRole from "../pages/clinic/EditRole";
import RoleDetails from "../pages/clinic/RoleDetails";
import RolePermissions from "../pages/clinic/RolePermissions";
import EmployeeList from "../pages/clinic/EmployeeList";
import CreateEmployee from "../pages/clinic/CreateEmployee";
import EditEmployee from "../pages/clinic/EditEmployee";
import EmployeeDetails from "../pages/clinic/EmployeeDetails";
import {
  BranchList,
  BranchForm,
  BranchDetails,
} from "../pages/clinic/BranchManagement";
import ClinicProfile from "../pages/clinic/ClinicProfile";
import ClinicSettings from "../pages/clinic/ClinicSettings";
import WorkingHours from "../pages/clinic/WorkingHours";
import AuditLogs from "../pages/clinic/AuditLogs";
import {
  DoctorList,
  DoctorProfileForm,
} from "../pages/clinic/DoctorManagement";
import BillingConfiguration from "../pages/clinic/BillingConfiguration";
import ServicesPackages from "../pages/clinic/ServicesPackages";
import WebsiteManagement from "../pages/clinic/WebsiteManagement";
import ClinicOperations from "../pages/clinic/ClinicOperations";
import DocumentManagement from "../pages/clinic/DocumentManagement";
import SupportTickets from "../pages/clinic/SupportTickets";
import LabWorkspace from "../pages/dashboards/LabWorkspace";
import DoctorLabRecords from "../pages/dashboards/DoctorLabRecords";
import ClinicConsultationOverview from "../pages/dashboards/ClinicConsultationOverview";
import { useAuth } from "../hooks/useAuth";
import { usePermissions } from "../hooks/usePermissions";

function ConsultationHome() {
  const { auth } = useAuth();
  const { can } = usePermissions();
  const role = auth?.activeMembership?.roleSlug;
  if (role === "doctor") return <DoctorConsultations />;
  if (role === "nurse") return <NurseTriageVitals />;
  if (can('vitals.create')) return <NurseTriageVitals />;
  if (["clinic_owner", "clinic_manager", "branch_manager"].includes(role))
    return <ClinicConsultationOverview />;
  return (
    <main className="card p-6">
      <h1 className="text-xl font-semibold">Access unavailable</h1>
      <p className="mt-2 text-sm text-slate-600">
        This consultation view is not configured for your role. Contact your
        clinic administrator.
      </p>
    </main>
  );
}

function WaitingQueueHome() {
  const { auth } = useAuth();
  return auth?.activeMembership?.roleSlug === 'nurse' ? <NurseWaitingQueue /> : <ClinicOperations section="queue" />;
}

const guard = (permission, el) => (
  <ProtectedRoute portal="staff" permission={permission}>
    {el}
  </ProtectedRoute>
);

/** Clinic-scoped routes. Route guards are UX only - each API call is authorised again by the server. */
export const roleRoutes = () => (
  <Route
    element={
      <ProtectedRoute portal="staff">
        <ClinicLayout />
      </ProtectedRoute>
    }
  >
    <Route path="/clinic/dashboard" element={<ClinicDashboard />} />
    <Route
      path="/clinic/patients"
      element={guard("patients.view", <ClinicOperations section="patients" />)}
    />
    <Route
      path="/clinic/documents"
      element={guard("medical_records.documents.view", <DocumentManagement />)}
    />
    <Route
      path="/clinic/appointments"
      element={guard(
        "appointments.view",
        <ClinicOperations section="appointments" />,
      )}
    />
    <Route
      path="/clinic/queue"
      element={guard("queue.view", <WaitingQueueHome />)}
    />
    <Route
      path="/clinic/consultations"
      element={
        <ProtectedRoute
          portal="staff"
          anyOf={["consultations.view", "vitals.create"]}
        >
          <ConsultationHome />
        </ProtectedRoute>
      }
    />
    <Route path="/clinic/support" element={<SupportTickets />} />
    <Route
      path="/clinic/profile"
      element={guard("clinic.settings.view", <ClinicProfile />)}
    />
    <Route
      path="/clinic/settings"
      element={guard("clinic.settings.view", <ClinicSettings />)}
    />
    <Route
      path="/clinic/working-hours"
      element={guard("clinic.settings.view", <WorkingHours />)}
    />
    <Route
      path="/clinic/audit-logs"
      element={guard("audit.view", <AuditLogs />)}
    />
    <Route
      path="/clinic/doctors"
      element={guard("employees.view", <DoctorList />)}
    />
    <Route
      path="/clinic/doctors/:membershipId"
      element={
        <ProtectedRoute
          portal="staff"
          permission="employees.update"
          anyOf={["doctor_schedule.manage"]}
        >
          <DoctorProfileForm />
        </ProtectedRoute>
      }
    />
    <Route
      path="/clinic/billing-settings"
      element={guard("billing.view", <BillingConfiguration />)}
    />
    <Route
      path="/clinic/services"
      element={guard("services.view", <ServicesPackages />)}
    />
    <Route
      path="/clinic/packages"
      element={guard("services.view", <ServicesPackages />)}
    />
    <Route
      path="/clinic/website"
      element={guard("website.manage", <WebsiteManagement />)}
    />
    <Route
      path="/doctor/dashboard"
      element={guard("consultations.view", <DoctorWorkspace />)}
    />
    <Route
      path="/doctor/lab-records"
      element={<ProtectedRoute portal="staff" anyOf={['lab.orders.view', 'lab.reports.view']}><DoctorLabRecords /></ProtectedRoute>}
    />
    <Route path="/doctor/prescriptions" element={guard("prescriptions.view", <DoctorPrescriptions />)} />
    <Route
      path="/reception/dashboard"
      element={guard("appointments.view", <ReceptionWorkspace />)}
    />
    <Route
      path="/nurse/dashboard"
      element={guard("vitals.create", <NurseWorkspace />)}
    />
    <Route
      path="/pharmacist/dashboard"
      element={<EmployeeDashboard title="Pharmacy dashboard" />}
    />
    <Route
      path="/lab/dashboard"
      element={guard("lab.view", <LabWorkspace section="dashboard" />)}
    />
    <Route
      path="/lab/orders"
      element={guard("lab.orders.view", <LabWorkspace section="orders" />)}
    />
    <Route
      path="/lab/orders/:id"
      element={guard("lab.orders.view", <LabWorkspace section="orders" />)}
    />
    <Route
      path="/lab/samples"
      element={guard("lab.samples.view", <LabWorkspace section="samples" />)}
    />
    <Route
      path="/lab/processing"
      element={guard("lab.samples.view", <LabWorkspace section="processing" />)}
    />
    <Route
      path="/lab/results"
      element={guard("lab.results.view", <LabWorkspace section="results" />)}
    />
    <Route
      path="/lab/reports"
      element={guard("lab.reports.view", <LabWorkspace section="reports" />)}
    />
    <Route
      path="/lab/catalogue"
      element={guard(
        "lab.catalogue.view",
        <LabWorkspace section="catalogue" />,
      )}
    />
    <Route
      path="/accountant/dashboard"
      element={<EmployeeDashboard title="Finance dashboard" />}
    />
    <Route
      path="/branch/dashboard"
      element={<EmployeeDashboard title="Branch dashboard" />}
    />
    <Route
      path="/custom/dashboard"
      element={<EmployeeDashboard title="Team dashboard" />}
    />

    <Route
      path="/clinic/branches"
      element={guard("branches.view", <BranchList />)}
    />
    <Route
      path="/clinic/branches/new"
      element={guard("branches.create", <BranchForm />)}
    />
    <Route
      path="/clinic/branches/:id"
      element={guard("branches.view", <BranchDetails />)}
    />
    <Route
      path="/clinic/branches/:id/edit"
      element={guard("branches.update", <BranchForm />)}
    />

    <Route
      path="/clinic/employees"
      element={guard("employees.view", <EmployeeList />)}
    />
    <Route
      path="/clinic/employees/create"
      element={guard("employees.create", <CreateEmployee />)}
    />
    <Route
      path="/clinic/employees/:id"
      element={guard("employees.view", <EmployeeDetails />)}
    />
    <Route
      path="/clinic/employees/:id/edit"
      element={guard("employees.update", <EditEmployee />)}
    />

    <Route path="/clinic/roles" element={guard("roles.view", <RoleList />)} />
    <Route
      path="/clinic/roles/create"
      element={guard("roles.create", <CreateRole />)}
    />
    <Route
      path="/clinic/roles/:id"
      element={guard("roles.view", <RoleDetails />)}
    />
    <Route
      path="/clinic/roles/:id/edit"
      element={guard("roles.update", <EditRole />)}
    />
    <Route
      path="/clinic/roles/:id/permissions"
      element={
        <ProtectedRoute
          portal="staff"
          permission="roles.view"
          anyOf={["roles.update", "roles.assign_permissions"]}
        >
          <RolePermissions />
        </ProtectedRoute>
      }
    />
  </Route>
);
