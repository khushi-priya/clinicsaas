// import { useCallback, useEffect, useMemo, useState } from "react";
// import { Link, useSearchParams } from "react-router-dom";
// import {
//   Activity,
//   ArrowRight,
//   Building2,
//   CalendarDays,
//   CheckCircle2,
//   Circle,
//   Clock3,
//   RefreshCw,
//   UserRound,
//   Users,
//   Wallet,
// } from "lucide-react";
// import { useAuth } from "../../hooks/useAuth";
// import { usePermissions } from "../../hooks/usePermissions";
// import Button from "../../components/common/Button";
// import ErrorMessage from "../../components/common/ErrorMessage";
// import LoadingSpinner from "../../components/common/LoadingSpinner";
// import { errorMessage } from "../../services/api";
// import { clinicService } from "../../services/clinicService";

// function MetricCard({ title, icon: Icon, metric, loading, description }) {
//   return (
//     <article className="card min-w-0 p-5">
//       <div className="flex items-start justify-between gap-3">
//         <div>
//           <p className="text-sm font-medium text-slate-500">{title}</p>
//           {loading ? (
//             <div className="mt-3 h-8 w-24 animate-pulse rounded bg-slate-100" />
//           ) : (
//             <p className="mt-2 text-2xl font-semibold text-slate-900">
//               {metric?.available
//                 ? metric.value.toLocaleString()
//                 : "Unavailable"}
//             </p>
//           )}
//         </div>
//         <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary-700">
//           <Icon className="h-5 w-5" aria-hidden />
//         </span>
//       </div>
//       <p className="mt-3 text-xs leading-5 text-slate-500">
//         {metric?.available ? metric.note || description : description}
//       </p>
//     </article>
//   );
// }

// function Unavailable({ children }) {
//   return (
//     <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-sm text-slate-600">
//       {children}
//     </div>
//   );
// }

// function ChecklistRow({ label, state, to, detail }) {
//   const complete = state?.available && state.complete;
//   const unavailable = !state?.available;
//   const content = (
//     <div className="flex items-start gap-3 py-3">
//       {unavailable ? (
//         <Circle
//           className="mt-0.5 h-4 w-4 shrink-0 text-slate-300"
//           aria-hidden
//         />
//       ) : complete ? (
//         <CheckCircle2
//           className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
//           aria-hidden
//         />
//       ) : (
//         <Circle
//           className="mt-0.5 h-4 w-4 shrink-0 text-amber-500"
//           aria-hidden
//         />
//       )}
//       <div className="min-w-0 flex-1">
//         <p className="text-sm font-medium text-slate-800">{label}</p>
//         <p className="mt-0.5 text-xs text-slate-500">
//           {unavailable
//             ? "Not available in this version"
//             : detail || (complete ? "Configured" : "Needs attention")}
//         </p>
//       </div>
//       {to && !unavailable && (
//         <ArrowRight className="mt-1 h-4 w-4 text-slate-400" aria-hidden />
//       )}
//     </div>
//   );
//   return to && !unavailable ? (
//     <Link
//       to={to}
//       className="block border-b border-slate-100 last:border-0 hover:bg-slate-50"
//     >
//       {content}
//     </Link>
//   ) : (
//     <div className="border-b border-slate-100 last:border-0">{content}</div>
//   );
// }

// export default function ClinicDashboard() {
//   const { auth } = useAuth();
//   const { can } = usePermissions();
//   const [searchParams, setSearchParams] = useSearchParams();
//   const selectedBranchId = searchParams.get("branchId") || "";
//   const [data, setData] = useState(null);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState("");

//   const load = useCallback(() => {
//     setLoading(true);
//     setData(null);
//     clinicService
//       .dashboardOverview(selectedBranchId ? { branchId: selectedBranchId } : {})
//       .then((response) => {
//         setData(response.data);
//         setError("");
//       })
//       .catch((e) => setError(errorMessage(e)))
//       .finally(() => setLoading(false));
//   }, [selectedBranchId]);
//   useEffect(() => {
//     load();
//   }, [load]);

//   const branchName = useMemo(
//     () =>
//       data?.branchScope?.branches.find(
//         (branch) => String(branch.id) === selectedBranchId,
//       )?.name,
//     [data, selectedBranchId],
//   );
//   const userName = auth?.user?.name?.trim().split(/\s+/)[0] || "there";
//   const clinicName =
//     data?.clinic?.name || auth?.activeClinic?.name || "your clinic";
//   const today = new Intl.DateTimeFormat(undefined, {
//     weekday: "long",
//     day: "numeric",
//     month: "long",
//     year: "numeric",
//   }).format(new Date());

//   if (loading && !data)
//     return (
//       <div className="space-y-5">
//         <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
//         <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
//           {[1, 2, 3, 4].map((x) => (
//             <div className="card h-36 animate-pulse bg-slate-50" key={x} />
//           ))}
//         </div>
//         <LoadingSpinner />
//       </div>
//     );
//   if (error && !data)
//     return (
//       <div className="space-y-4">
//         <h1 className="text-2xl font-semibold text-slate-900">
//           Clinic dashboard
//         </h1>
//         <ErrorMessage>{error}</ErrorMessage>
//         <Button variant="secondary" icon={RefreshCw} onClick={load}>
//           Retry
//         </Button>
//       </div>
//     );

//   const metrics = data?.metrics || {};
//   const visibleMetrics = [
//     {
//       key: "patients",
//       title: "Total patients",
//       icon: Users,
//       description: "Patients registered with this clinic.",
//     },
//     {
//       key: "appointments",
//       title: "Today's appointments",
//       icon: CalendarDays,
//       description: "Booked, confirmed and checked in visits today.",
//     },
//     {
//       key: "activeDoctors",
//       title: "Active doctor accounts",
//       icon: UserRound,
//       description: "Active clinic employee accounts assigned to a doctor role.",
//     },
//     {
//       key: "revenueToday",
//       title: "Today's collection",
//       icon: Wallet,
//       description:
//         "Billing and verified payment tracking are not available yet.",
//     },
//   ];

//   return (
//     <div className="space-y-6">
//       <section className="card flex flex-col justify-between gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
//         <div>
//           <p className="text-sm font-medium text-primary-700">{today}</p>
//           <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
//             Good day, {userName}
//           </h1>
//           <p className="mt-1 text-sm text-slate-500">
//             {clinicName}
//             {branchName ? ` · ${branchName}` : " · Clinic overview"}
//           </p>
//         </div>
//         <div className="flex flex-wrap items-center gap-3">
//           {data?.branchScope?.branches?.length > 0 && (
//             <label className="text-xs font-medium text-slate-600">
//               Branch
//               <select
//                 aria-label="Filter dashboard by branch"
//                 className="field mt-1 min-w-44"
//                 value={selectedBranchId}
//                 onChange={(e) =>
//                   setSearchParams(
//                     e.target.value ? { branchId: e.target.value } : {},
//                   )
//                 }
//               >
//                 {data.branchScope.allBranches && (
//                   <option value="">All branches</option>
//                 )}
//                 {data.branchScope.branches.map((branch) => (
//                   <option value={branch.id} key={branch.id}>
//                     {branch.name}
//                   </option>
//                 ))}
//               </select>
//             </label>
//           )}
//           <Button
//             variant="secondary"
//             icon={RefreshCw}
//             disabled={loading}
//             onClick={load}
//           >
//             Refresh
//           </Button>
//         </div>
//       </section>
//       {error && (
//         <div className="flex items-center justify-between gap-3">
//           <ErrorMessage>{error}</ErrorMessage>
//           <Button size="sm" variant="secondary" onClick={load}>
//             Retry
//           </Button>
//         </div>
//       )}

//       {data?.mediaConfiguration?.storage?.configured === false &&
//         can("website.manage") && (
//           <section
//             className="rounded-xl border border-amber-300 bg-amber-50 p-4"
//             role="status"
//           >
//             <h2 className="font-semibold text-amber-950">
//               Clinic website image storage is unavailable
//             </h2>
//             <p className="mt-1 text-sm text-amber-900">
//               {data.mediaConfiguration.storage.message} Clinic profiles and
//               other dashboard features remain available.
//             </p>
//             <Link
//               to="/clinic/website"
//               className="mt-3 inline-flex text-sm font-semibold text-primary-800 hover:underline"
//             >
//               Review website content and publication requirements
//             </Link>
//           </section>
//         )}

//       <section
//         aria-label="Clinic key metrics"
//         className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
//       >
//         {visibleMetrics
//           .filter((card) => card.key !== "patients" || can("patients.view"))
//           .filter(
//             (card) => card.key !== "appointments" || can("appointments.view"),
//           )
//           .filter(
//             (card) => card.key !== "activeDoctors" || can("employees.view"),
//           )
//           .filter((card) => card.key !== "revenueToday" || can("billing.view"))
//           .map((card) => (
//             <MetricCard
//               key={card.key}
//               {...card}
//               metric={metrics[card.key]}
//               loading={loading}
//             />
//           ))}
//       </section>

//       <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(18rem,1fr)]">
//         <section className="card p-5 sm:p-6">
//           <div className="flex items-start gap-3">
//             <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700">
//               <CalendarDays className="h-5 w-5" aria-hidden />
//             </span>
//             <div>
//               <h2 className="font-semibold text-slate-900">
//                 Today's appointments
//               </h2>
//               <p className="mt-1 text-sm text-slate-500">
//                 Daily schedule and upcoming visits
//               </p>
//             </div>
//           </div>
//           <div className="mt-5">
//             {data?.appointments?.available ? (
//               data.appointments.items.length ? (
//                 <ul className="divide-y divide-slate-100">
//                   {data.appointments.items.slice(0, 6).map((item) => (
//                     <li
//                       key={item.id}
//                       className="flex items-center justify-between gap-3 py-3"
//                     >
//                       <div>
//                         <p className="text-sm font-medium text-slate-800">
//                           {item.patient?.firstName} {item.patient?.lastName}
//                         </p>
//                         <p className="text-xs text-slate-500">
//                           {item.doctor?.user?.name || "Doctor"} · {item.status}
//                         </p>
//                       </div>
//                       <time className="text-sm text-slate-600">
//                         {item.startTime?.slice(0, 5)}
//                       </time>
//                     </li>
//                   ))}
//                 </ul>
//               ) : (
//                 <Unavailable>No appointments are booked for today.</Unavailable>
//               )
//             ) : (
//               <Unavailable>
//                 You do not have permission to view appointments.
//               </Unavailable>
//             )}
//             <Link
//               to="/clinic/appointments"
//               className="mt-4 inline-flex text-sm font-medium text-primary-700 hover:underline"
//             >
//               Open appointments
//             </Link>
//           </div>
//         </section>
//         <section className="card p-5 sm:p-6">
//           <div className="flex items-start gap-3">
//             <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
//               <UserRound className="h-5 w-5" aria-hidden />
//             </span>
//             <div>
//               <h2 className="font-semibold text-slate-900">Doctor overview</h2>
//               <p className="mt-1 text-sm text-slate-500">
//                 Clinic accounts with a doctor role
//               </p>
//             </div>
//           </div>
//           {can("employees.view") && metrics.activeDoctors?.available ? (
//             <div className="mt-5">
//               <p className="text-3xl font-semibold text-slate-900">
//                 {metrics.activeDoctors.value}
//               </p>
//               <p className="mt-1 text-sm text-slate-500">
//                 Active doctor accounts
//               </p>
//               <p className="mt-3 text-xs text-slate-500">
//                 Professional profiles and branch-specific schedules are managed
//                 separately. Schedules do not determine appointment availability.
//               </p>
//               <Link
//                 to="/clinic/doctors"
//                 className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary-700 hover:underline"
//               >
//                 Manage doctors <ArrowRight className="h-4 w-4" />
//               </Link>
//             </div>
//           ) : (
//             <div className="mt-5">
//               <Unavailable>
//                 Employee overview permission is required to view this count.
//               </Unavailable>
//             </div>
//           )}
//         </section>
//       </div>

//       <div className="grid gap-5 xl:grid-cols-2">
//         <section className="card p-5 sm:p-6">
//           <div className="flex items-center gap-3">
//             <Activity className="h-5 w-5 text-primary-700" aria-hidden />
//             <div>
//               <h2 className="font-semibold text-slate-900">
//                 Recent clinic activity
//               </h2>
//               <p className="mt-1 text-sm text-slate-500">
//                 Administrative actions from the clinic audit log
//               </p>
//             </div>
//           </div>
//           {!data?.recentActivity?.available ? (
//             <div className="mt-4">
//               <Unavailable>
//                 Activity is not available for your permissions.
//               </Unavailable>
//             </div>
//           ) : data.recentActivity.items.length === 0 ? (
//             <div className="mt-4">
//               <Unavailable>No recorded activity for this view yet.</Unavailable>
//             </div>
//           ) : (
//             <ul className="mt-4 divide-y divide-slate-100">
//               {data.recentActivity.items.map((item) => (
//                 <li
//                   key={item.id}
//                   className="flex items-start justify-between gap-3 py-3"
//                 >
//                   <div className="min-w-0">
//                     <p className="text-sm font-medium capitalize text-slate-800">
//                       {item.description}
//                     </p>
//                     <p className="mt-0.5 text-xs text-slate-500">
//                       {item.actor}
//                       {item.branch ? ` · ${item.branch}` : ""}
//                       {item.entityType ? ` · ${item.entityType}` : ""}
//                     </p>
//                   </div>
//                   <time
//                     className="shrink-0 text-xs text-slate-500"
//                     dateTime={item.createdAt}
//                   >
//                     {new Date(item.createdAt).toLocaleString()}
//                   </time>
//                 </li>
//               ))}
//             </ul>
//           )}
//         </section>

//         <section className="card p-5 sm:p-6">
//           <div className="flex items-center gap-3">
//             <CheckCircle2 className="h-5 w-5 text-primary-700" aria-hidden />
//             <div>
//               <h2 className="font-semibold text-slate-900">Clinic setup</h2>
//               <p className="mt-1 text-sm text-slate-500">
//                 Configuration status based on saved clinic data
//               </p>
//             </div>
//           </div>
//           <div className="mt-3">
//             <ChecklistRow
//               label="Clinic profile"
//               state={data?.setup?.clinicProfile}
//             />
//             <ChecklistRow
//               label="Branch configuration"
//               state={data?.setup?.branchConfiguration}
//               to={can("branches.view") ? "/clinic/branches" : undefined}
//               detail={`${data?.setup?.branchConfiguration?.value || 0} accessible active branches`}
//             />
//             <ChecklistRow
//               label="Working hours & holidays"
//               state={data?.setup?.workingHours}
//               to={
//                 can("clinic.settings.view")
//                   ? "/clinic/working-hours"
//                   : can("branches.view")
//                     ? "/clinic/branches"
//                     : undefined
//               }
//               detail={`${data?.setup?.workingHours?.clinicDefaultConfigured ? "Clinic defaults configured" : "No clinic default"} · ${data?.setup?.workingHours?.configuredBranches || 0} branches have overrides`}
//             />
//             <ChecklistRow
//               label="Employee accounts"
//               state={data?.setup?.employeeAccounts}
//               to={can("employees.view") ? "/clinic/employees" : undefined}
//             />
//             <ChecklistRow
//               label="Doctor profiles"
//               state={data?.setup?.doctorProfiles}
//               to={can("employees.view") ? "/clinic/doctors" : undefined}
//               detail={`${data?.setup?.doctorProfiles?.configured || 0} of ${data?.setup?.doctorProfiles?.total || 0} active doctor accounts have a complete profile`}
//             />
//             <ChecklistRow
//               label="Clinic settings"
//               state={data?.setup?.clinicSettings}
//             />
//           </div>
//         </section>
//       </div>

//       <div className="grid gap-5 xl:grid-cols-2">
//         {can("patients.view") && (
//           <section className="card p-5 sm:p-6">
//             <div className="flex items-center gap-3">
//               <Users className="h-5 w-5 text-primary-700" aria-hidden />
//               <div>
//                 <h2 className="font-semibold text-slate-900">
//                   Patient activity
//                 </h2>
//                 <p className="mt-1 text-sm text-slate-500">
//                   Recently registered patients
//                 </p>
//               </div>
//             </div>
//             {data?.patientActivity?.items?.length ? (
//               <ul className="mt-4 divide-y divide-slate-100">
//                 {data.patientActivity.items.map((p) => (
//                   <li className="flex justify-between py-3 text-sm" key={p.id}>
//                     <span className="font-medium text-slate-800">
//                       {p.firstName} {p.lastName}
//                     </span>
//                     <span className="text-slate-500">{p.patientNumber}</span>
//                   </li>
//                 ))}
//               </ul>
//             ) : (
//               <div className="mt-4">
//                 <Unavailable>
//                   No clinic patients are registered yet.
//                 </Unavailable>
//               </div>
//             )}
//             <Link
//               to="/clinic/patients"
//               className="mt-3 inline-flex text-sm font-medium text-primary-700 hover:underline"
//             >
//               Manage patients
//             </Link>
//           </section>
//         )}
//         {can("billing.view") && (
//           <section className="card p-5 sm:p-6">
//             <div className="flex items-center gap-3">
//               <Wallet className="h-5 w-5 text-primary-700" aria-hidden />
//               <div>
//                 <h2 className="font-semibold text-slate-900">
//                   Revenue overview
//                 </h2>
//                 <p className="mt-1 text-sm text-slate-500">
//                   Collections and outstanding balances
//                 </p>
//               </div>
//             </div>
//             <div className="mt-4">
//               <Unavailable>
//                 Billing records and verified payments are not implemented yet.
//               </Unavailable>
//             </div>
//           </section>
//         )}
//       </div>

//       <section className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
//         <div>
//           <h2 className="font-semibold text-slate-900">Quick actions</h2>
//           <p className="mt-1 text-sm text-slate-500">
//             Shortcuts to available clinic workflows
//           </p>
//         </div>
//         <div className="flex flex-wrap gap-2">
//           {can("employees.create") && (
//             <Link to="/clinic/employees/create">
//               <Button icon={Users}>Add employee</Button>
//             </Link>
//           )}
//           {can("branches.create") && (
//             <Link to="/clinic/branches/new">
//               <Button variant="secondary" icon={Building2}>
//                 Add branch
//               </Button>
//             </Link>
//           )}
//           {can("employees.view") && (
//             <Link to="/clinic/employees">
//               <Button variant="secondary" icon={Clock3}>
//                 Manage team
//               </Button>
//             </Link>
//           )}
//         </div>
//       </section>
//       {data?.subscription?.available === false && can("subscription.view") && (
//         <p className="text-xs text-slate-500">
//           Subscription overview is unavailable because clinic subscription
//           records are not implemented.
//         </p>
//       )}
//     </div>
//   );
// }


import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock3,
  RefreshCw,
  Receipt,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { usePermissions } from "../../hooks/usePermissions";
import Button from "../../components/common/Button";
import ErrorMessage from "../../components/common/ErrorMessage";
import LoadingSpinner from "../../components/common/LoadingSpinner";
import { errorMessage } from "../../services/api";
import { clinicService } from "../../services/clinicService";

function MetricCard({ title, icon: Icon, metric, loading, description, currency }) {
  return (
    <article className="card min-w-0 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          {loading ? (
            <div className="mt-3 h-8 w-24 animate-pulse rounded bg-slate-100" />
          ) : (
            <p className="mt-2 text-2xl font-semibold text-slate-900">
              {metric?.available
                ? typeof metric.value === "number" && currency
                  ? `${currency} ${metric.value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                  : metric.value.toLocaleString()
                : "Unavailable"}
            </p>
          )}
        </div>
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary-700">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
      </div>
      <p className="mt-3 text-xs leading-5 text-slate-500">
        {metric?.available ? metric.note || description : description}
      </p>
    </article>
  );
}

function Unavailable({ children }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-sm text-slate-600">
      {children}
    </div>
  );
}

function ChecklistRow({ label, state, to, detail }) {
  const complete = state?.available && state.complete;
  const unavailable = !state?.available;

  const content = (
    <div className="flex items-start gap-3 py-3">
      {unavailable ? (
        <Circle
          className="mt-0.5 h-4 w-4 shrink-0 text-slate-300"
          aria-hidden
        />
      ) : complete ? (
        <CheckCircle2
          className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
          aria-hidden
        />
      ) : (
        <Circle
          className="mt-0.5 h-4 w-4 shrink-0 text-amber-500"
          aria-hidden
        />
      )}

      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-slate-800">{label}</p>
        <p className="mt-0.5 text-xs text-slate-500">
          {unavailable
            ? "Not available in this version"
            : detail || (complete ? "Configured" : "Needs attention")}
        </p>
      </div>

      {to && !unavailable && (
        <ArrowRight className="mt-1 h-4 w-4 text-slate-400" aria-hidden />
      )}
    </div>
  );

  return to && !unavailable ? (
    <Link
      to={to}
      className="block border-b border-slate-100 last:border-0 hover:bg-slate-50"
    >
      {content}
    </Link>
  ) : (
    <div className="border-b border-slate-100 last:border-0">{content}</div>
  );
}

export default function ClinicDashboard() {
  const { auth } = useAuth();
  const { can } = usePermissions();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedBranchId = searchParams.get("branchId") || "";

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    setData(null);

    clinicService
      .dashboardOverview(
        selectedBranchId ? { branchId: selectedBranchId } : {},
      )
      .then((response) => {
        setData(response.data);
        setError("");
      })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, [selectedBranchId]);

  useEffect(() => {
    load();
  }, [load]);

  const branchName = useMemo(
    () =>
      data?.branchScope?.branches.find(
        (branch) => String(branch.id) === selectedBranchId,
      )?.name,
    [data, selectedBranchId],
  );

  const userName = auth?.user?.name?.trim().split(/\s+/)[0] || "there";
  const clinicName =
    data?.clinic?.name || auth?.activeClinic?.name || "your clinic";

  const today = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  if (loading && !data) {
    return (
      <div className="space-y-5">
        <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((x) => (
            <div className="card h-36 animate-pulse bg-slate-50" key={x} />
          ))}
        </div>
        <LoadingSpinner />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold text-slate-900">
          Clinic dashboard
        </h1>
        <ErrorMessage>{error}</ErrorMessage>
        <Button variant="secondary" icon={RefreshCw} onClick={load}>
          Retry
        </Button>
      </div>
    );
  }

  const metrics = data?.metrics || {};

  const visibleMetrics = [
    {
      key: "patients",
      title: "Total patients",
      icon: Users,
      description: "Patients registered with this clinic.",
    },
    {
      key: "appointments",
      title: "Today's appointments",
      icon: CalendarDays,
      description: "Booked, confirmed and checked in visits today.",
    },
    {
      key: "activeDoctors",
      title: "Active doctor accounts",
      icon: UserRound,
      description:
        "Active clinic employee accounts assigned to a doctor role.",
    },
    {
      key: "revenueToday",
      title: "Today's collection",
      icon: Wallet,
      description: "Payments recorded against clinic invoices today.",
      currency: data?.revenue?.currency,
    },
    {
      key: "pendingPayments",
      title: "Outstanding invoices",
      icon: Receipt,
      description: "Remaining balance on unpaid and partially paid clinic invoices.",
      currency: data?.revenue?.currency,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome header */}
      <section className="relative isolate flex flex-col justify-between gap-5 overflow-hidden rounded-[1.75rem] bg-[#123b50] p-5 text-white shadow-xl shadow-[#123b50]/10 sm:flex-row sm:items-center sm:p-7">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_90%_15%,rgba(91,193,189,.3),transparent_40%),linear-gradient(120deg,#123b50,#16485d)]" />
        <div>
          <p className="text-xs font-bold uppercase tracking-[.18em] text-[#9bdad5]">{today}</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Good day, {userName}
          </h1>
          <p className="mt-2 text-sm text-slate-200">
            {clinicName}
            {branchName ? ` · ${branchName}` : " · Clinic overview"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {data?.branchScope?.branches?.length > 0 && (
            <label className="text-xs font-semibold text-slate-200">
              Branch
              <select
                aria-label="Filter dashboard by branch"
                className="mt-1 min-w-44 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-sm text-white outline-none focus:ring-2 focus:ring-[#9bdad5] [&>option]:text-slate-900"
                value={selectedBranchId}
                onChange={(e) =>
                  setSearchParams(
                    e.target.value ? { branchId: e.target.value } : {},
                  )
                }
              >
                {data.branchScope.allBranches && (
                  <option value="">All branches</option>
                )}
                {data.branchScope.branches.map((branch) => (
                  <option value={branch.id} key={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          <Button
            variant="secondary"
            icon={RefreshCw}
            disabled={loading}
            onClick={load}
          >
            Refresh
          </Button>
        </div>
      </section>

      {error && (
        <div className="flex items-center justify-between gap-3">
          <ErrorMessage>{error}</ErrorMessage>
          <Button size="sm" variant="secondary" onClick={load}>
            Retry
          </Button>
        </div>
      )}

      {/* Quick actions - moved above the four metric cards */}
      <section className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h2 className="font-semibold text-slate-900">Quick actions</h2>
          <p className="mt-1 text-sm text-slate-500">
            Shortcuts to available clinic workflows
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {can("employees.create") && (
            <Link to="/clinic/employees/create">
              <Button icon={Users}>Add employee</Button>
            </Link>
          )}

          {can("branches.create") && (
            <Link to="/clinic/branches/new">
              <Button variant="secondary" icon={Building2}>
                Add branch
              </Button>
            </Link>
          )}

          {can("employees.view") && (
            <Link to="/clinic/employees">
              <Button variant="secondary" icon={Clock3}>
                Manage team
              </Button>
            </Link>
          )}
        </div>
      </section>

      {/* Clinic website storage warning */}
      {data?.mediaConfiguration?.storage?.configured === false &&
        can("website.manage") && (
          <section
            className="rounded-xl border border-amber-300 bg-amber-50 p-4"
            role="status"
          >
            <h2 className="font-semibold text-amber-950">
              Clinic website image storage is unavailable
            </h2>
            <p className="mt-1 text-sm text-amber-900">
              {data.mediaConfiguration.storage.message} Clinic profiles and
              other dashboard features remain available.
            </p>
            <Link
              to="/clinic/website"
              className="mt-3 inline-flex text-sm font-semibold text-primary-800 hover:underline"
            >
              Review website content and publication requirements
            </Link>
          </section>
        )}

      {/* Four metric cards */}
      <section
        aria-label="Clinic key metrics"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {visibleMetrics
          .filter((card) => card.key !== "patients" || can("patients.view"))
          .filter(
            (card) =>
              card.key !== "appointments" || can("appointments.view"),
          )
          .filter(
            (card) =>
              card.key !== "activeDoctors" || can("employees.view"),
          )
          .filter(
            (card) => card.key !== "revenueToday" || can("billing.view"),
          )
          .filter((card) => card.key !== "pendingPayments" || can("billing.view"))
          .map((card) => (
            <MetricCard
              key={card.key}
              {...card}
              metric={metrics[card.key]}
              currency={card.currency}
              loading={loading}
            />
          ))}
      </section>

      {/* Appointments and doctor overview */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(18rem,1fr)]">
        <section className="card p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700">
              <CalendarDays className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <h2 className="font-semibold text-slate-900">
                Today's appointments
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Daily schedule and upcoming visits
              </p>
            </div>
          </div>

          <div className="mt-5">
            {data?.appointments?.available ? (
              data.appointments.items.length ? (
                <ul className="divide-y divide-slate-100">
                  {data.appointments.items.slice(0, 6).map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div>
                        <p className="text-sm font-medium text-slate-800">
                          {item.patient?.firstName} {item.patient?.lastName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {item.doctor?.user?.name || "Doctor"} · {item.status}
                        </p>
                      </div>
                      <time className="text-sm text-slate-600">
                        {item.startTime?.slice(0, 5)}
                      </time>
                    </li>
                  ))}
                </ul>
              ) : (
                <Unavailable>No appointments are booked for today.</Unavailable>
              )
            ) : (
              <Unavailable>
                You do not have permission to view appointments.
              </Unavailable>
            )}

            <Link
              to="/clinic/appointments"
              className="mt-4 inline-flex text-sm font-medium text-primary-700 hover:underline"
            >
              Open appointments
            </Link>
          </div>
        </section>

        <section className="card p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
              <UserRound className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <h2 className="font-semibold text-slate-900">
                Doctor overview
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Clinic accounts with a doctor role
              </p>
            </div>
          </div>

          {can("employees.view") && metrics.activeDoctors?.available ? (
            <div className="mt-5">
              <p className="text-3xl font-semibold text-slate-900">
                {metrics.activeDoctors.value}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Active doctor accounts
              </p>
              <p className="mt-3 text-xs text-slate-500">
                Professional profiles and branch-specific schedules are managed
                separately. Schedules do not determine appointment availability.
              </p>
              <Link
                to="/clinic/doctors"
                className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary-700 hover:underline"
              >
                Manage doctors <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <div className="mt-5">
              <Unavailable>
                Employee overview permission is required to view this count.
              </Unavailable>
            </div>
          )}
        </section>
      </div>

      {/* Recent activity and clinic setup */}
      <div className="grid gap-5 xl:grid-cols-2">
        <section className="card p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <Activity className="h-5 w-5 text-primary-700" aria-hidden />
            <div>
              <h2 className="font-semibold text-slate-900">
                Recent clinic activity
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Administrative actions from the clinic audit log
              </p>
            </div>
          </div>

          {!data?.recentActivity?.available ? (
            <div className="mt-4">
              <Unavailable>
                Activity is not available for your permissions.
              </Unavailable>
            </div>
          ) : data.recentActivity.items.length === 0 ? (
            <div className="mt-4">
              <Unavailable>No recorded activity for this view yet.</Unavailable>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {data.recentActivity.items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium capitalize text-slate-800">
                      {item.description}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {item.actor}
                      {item.branch ? ` · ${item.branch}` : ""}
                      {item.entityType ? ` · ${item.entityType}` : ""}
                    </p>
                  </div>
                  <time
                    className="shrink-0 text-xs text-slate-500"
                    dateTime={item.createdAt}
                  >
                    {new Date(item.createdAt).toLocaleString()}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-primary-700" aria-hidden />
            <div>
              <h2 className="font-semibold text-slate-900">Clinic setup</h2>
              <p className="mt-1 text-sm text-slate-500">
                Configuration status based on saved clinic data
              </p>
            </div>
          </div>

          <div className="mt-3">
            <ChecklistRow
              label="Clinic profile"
              state={data?.setup?.clinicProfile}
            />
            <ChecklistRow
              label="Branch configuration"
              state={data?.setup?.branchConfiguration}
              to={can("branches.view") ? "/clinic/branches" : undefined}
              detail={`${data?.setup?.branchConfiguration?.value || 0} accessible active branches`}
            />
            <ChecklistRow
              label="Working hours & holidays"
              state={data?.setup?.workingHours}
              to={
                can("clinic.settings.view")
                  ? "/clinic/working-hours"
                  : can("branches.view")
                    ? "/clinic/branches"
                    : undefined
              }
              detail={`${data?.setup?.workingHours?.clinicDefaultConfigured ? "Clinic defaults configured" : "No clinic default"} · ${data?.setup?.workingHours?.configuredBranches || 0} branches have overrides`}
            />
            <ChecklistRow
              label="Employee accounts"
              state={data?.setup?.employeeAccounts}
              to={can("employees.view") ? "/clinic/employees" : undefined}
            />
            <ChecklistRow
              label="Doctor profiles"
              state={data?.setup?.doctorProfiles}
              to={can("employees.view") ? "/clinic/doctors" : undefined}
              detail={`${data?.setup?.doctorProfiles?.configured || 0} of ${data?.setup?.doctorProfiles?.total || 0} active doctor accounts have a complete profile`}
            />
            <ChecklistRow
              label="Clinic settings"
              state={data?.setup?.clinicSettings}
            />
          </div>
        </section>
      </div>

      {/* Patient activity and revenue */}
      <div className="grid gap-5 xl:grid-cols-2">
        {can("patients.view") && (
          <section className="card p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <Users className="h-5 w-5 text-primary-700" aria-hidden />
              <div>
                <h2 className="font-semibold text-slate-900">
                  Patient activity
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Recently registered patients
                </p>
              </div>
            </div>

            {data?.patientActivity?.items?.length ? (
              <ul className="mt-4 divide-y divide-slate-100">
                {data.patientActivity.items.map((p) => (
                  <li
                    className="flex justify-between py-3 text-sm"
                    key={p.id}
                  >
                    <span className="font-medium text-slate-800">
                      {p.firstName} {p.lastName}
                    </span>
                    <span className="text-slate-500">{p.patientNumber}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="mt-4">
                <Unavailable>
                  No clinic patients are registered yet.
                </Unavailable>
              </div>
            )}

            <Link
              to="/clinic/patients"
              className="mt-3 inline-flex text-sm font-medium text-primary-700 hover:underline"
            >
              Manage patients
            </Link>
          </section>
        )}

        {can("billing.view") && (
          <section className="card p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <Wallet className="h-5 w-5 text-primary-700" aria-hidden />
              <div>
                <h2 className="font-semibold text-slate-900">
                  Revenue overview
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Collections and outstanding balances
                </p>
              </div>
            </div>

            <div className="mt-4">
              <Unavailable>
                Billing records and verified payments are not implemented yet.
              </Unavailable>
            </div>
          </section>
        )}
      </div>

      {data?.subscription?.available === false &&
        can("subscription.view") && (
          <p className="text-xs text-slate-500">
            Subscription overview is unavailable because clinic subscription
            records are not implemented.
          </p>
        )}
    </div>
  );
}
