
import { useEffect, useState } from "react";
import {
  Download,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  X,
  MessageCircle,
} from "lucide-react";

import { clinicService as api } from "../../services/clinicService";
import StatusToggle from "../../components/common/StatusToggle";



const card =
  "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

const button =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-primary-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-800 disabled:opacity-50 disabled:cursor-not-allowed";

const input =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm";


function Page({
  title,
  description,
  children,
  onRefresh,
  action,
  refreshing = false,
}) {
  return (
    <div className="w-full min-w-0 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-primary-700">
            Platform administration
          </p>

          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            {title}
          </h1>

          <p className="mt-1 text-sm text-slate-600">
            {description}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {action}

          {onRefresh && (
            <button
              type="button"
              disabled={refreshing}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              onClick={onRefresh}
            >
              <RefreshCw
                className={`h-4 w-4 ${
                  refreshing ? "animate-spin" : ""
                }`}
              />
              {refreshing ? "Refreshing..." : "Refresh"}
            </button>
          )}
        </div>
      </div>

      {children}
    </div>
  );
}


function useLoad(loader, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    setBusy(true);
    setError("");

    try {
      const r = await loader();
      setData(r.data || r);
    } catch (e) {
      setError(
        e.response?.data?.message || e.message || "Could not load data"
      );
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    refresh();
  }, deps);

  return { data, error, busy, refresh, setData };
}

function Table({ columns, rows, empty = "No records found." }) {
  return (
    <div className={card + " overflow-x-auto p-0"}>
      <table className="min-w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            {columns.map((c) => (
              <th key={c.label} className="px-4 py-3">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100">
          {rows.length ? (
            rows.map((r, i) => (
              <tr key={r.id || i} className="text-slate-700">
                {columns.map((c) => (
                  <td key={c.label} className="px-4 py-3 align-top">
                    {c.render ? c.render(r) : (r[c.key] ?? "—")}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td
                colSpan={columns.length}
                className="px-4 py-10 text-center text-slate-500"
              >
                {empty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function Alert({ error }) {
  return error ? (
    <div
      role="alert"
      className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
    >
      {error}
    </div>
  ) : null;
}

function Modal({ title, description, onClose, children, maxWidth = "max-w-2xl" }) {
  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/50 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`max-h-[90vh] w-full ${maxWidth} overflow-y-auto rounded-2xl bg-white shadow-2xl`}
        role="dialog"
        aria-modal="true"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{title}</h2>
            {description && (
              <p className="mt-1 text-sm text-slate-500">{description}</p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}

function useAction(refresh) {
  const [error, setError] = useState("");

  async function run(fn) {
    setError("");

    try {
      await fn();
      await refresh();
    } catch (e) {
      setError(
        e.response?.data?.message || e.message || "Action failed"
      );
    }
  }

  return { error, run };
}

// ======================================================
// SUBSCRIPTION PLANS
// ======================================================

export function SubscriptionPlans() {
  const q = useLoad(() => api.adminPlans({ limit: 100 }), []);
  const mods = useLoad(() => api.adminModules({ limit: 100 }), []);
  const a = useAction(q.refresh);

  const initialForm = {
    code: "",
    name: "",
    monthlyPrice: "",
    annualPrice: "",
    trialDays: "0",
    maxDoctors: "1",
    maxEmployees: "5",
    maxBranches: "1",
    maxPatients: "100",
    description: "",
    moduleIds: [],
  };

  const [form, F] = useState(initialForm);
  const [edit, E] = useState(null);
  const [showModal, setShowModal] = useState(false);

  function closeModal() {
    setShowModal(false);
    E(null);
    F({ ...initialForm, moduleIds: [] });
  }

  function openCreateModal() {
    E(null);
    F({ ...initialForm, moduleIds: [] });
    setShowModal(true);
  }

  function openEditModal(plan) {
    E(plan.id);
    F({
      code: plan.code || "",
      name: plan.name || "",
      monthlyPrice: plan.monthlyPrice ?? "",
      annualPrice: plan.annualPrice ?? "",
      trialDays: String(plan.trialDays ?? 0),
      maxDoctors: String(plan.maxDoctors ?? 1),
      maxEmployees: String(plan.maxEmployees ?? 5),
      maxBranches: String(plan.maxBranches ?? 1),
      maxPatients: String(plan.maxPatients ?? 100),
      description: plan.description || "",
      moduleIds: (plan.modules || []).map((m) => Number(m.id)),
    });
    setShowModal(true);
  }

  function toggleModule(id) {
    const moduleId = Number(id);

    F((prev) => ({
      ...prev,
      moduleIds: prev.moduleIds.includes(moduleId)
        ? prev.moduleIds.filter((x) => x !== moduleId)
        : [...prev.moduleIds, moduleId],
    }));
  }

  async function save(e) {
    e.preventDefault();

    await a.run(async () => {
      const body = {
        ...form,
        monthlyPrice:
          form.monthlyPrice === "" ? null : Number(form.monthlyPrice),
        annualPrice:
          form.annualPrice === "" ? null : Number(form.annualPrice),
        trialDays: Number(form.trialDays),
        maxDoctors: Number(form.maxDoctors),
        maxEmployees: Number(form.maxEmployees),
        maxBranches: Number(form.maxBranches),
        maxPatients: Number(form.maxPatients),
        moduleIds: form.moduleIds.map(Number),
      };

      if (edit) {
        await api.updateAdminPlan(edit, body);
      } else {
        await api.createAdminPlan(body);
      }

      closeModal();
    });
  }

  const moduleList = mods.data?.items || [];

  return (
    <Page
      title="Subscription plans"
      description="Define plan pricing, usage limits, trials and available features."
      onRefresh={q.refresh}
      action={
        <button
          type="button"
          className={button}
          onClick={openCreateModal}
        >
          <Plus className="h-4 w-4" />
          Create plan
        </button>
      }
    >
      <Alert error={q.error || mods.error || a.error} />

      {showModal && (
        <Modal
          title={edit ? "Edit subscription plan" : "Create subscription plan"}
          description="Configure pricing, usage limits and included modules."
          onClose={closeModal}
        >
          <form onSubmit={save}>
            <div className="grid gap-4 p-6 sm:grid-cols-2">
              {[
                "code",
                "name",
                "monthlyPrice",
                "annualPrice",
                "trialDays",
                "maxDoctors",
                "maxEmployees",
                "maxBranches",
                "maxPatients",
              ].map((k) => (
                <label
                  key={k}
                  className="text-xs font-medium capitalize text-slate-600"
                >
                  {k.replace(/[A-Z]/g, " $&")}

                  <input
                    className={input + " mt-1"}
                    value={form[k] ?? ""}
                    required={["code", "name"].includes(k)}
                    min={
                      [
                        "monthlyPrice",
                        "annualPrice",
                        "trialDays",
                        "maxDoctors",
                        "maxEmployees",
                        "maxBranches",
                        "maxPatients",
                      ].includes(k)
                        ? 0
                        : undefined
                    }
                    type={
                      [
                        "monthlyPrice",
                        "annualPrice",
                        "trialDays",
                        "maxDoctors",
                        "maxEmployees",
                        "maxBranches",
                        "maxPatients",
                      ].includes(k)
                        ? "number"
                        : "text"
                    }
                    onChange={(e) =>
                      F((prev) => ({ ...prev, [k]: e.target.value }))
                    }
                  />
                </label>
              ))}

              <label className="text-xs font-medium text-slate-600 sm:col-span-2">
                Description
                <textarea
                  className={input + " mt-1"}
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    F((prev) => ({ ...prev, description: e.target.value }))
                  }
                  placeholder="Describe this subscription plan"
                />
              </label>

              <div className="sm:col-span-2">
                <p className="mb-3 text-sm font-semibold text-slate-700">
                  Included modules
                </p>

                {mods.busy ? (
                  <p className="text-sm text-slate-500">Loading modules...</p>
                ) : moduleList.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    No platform modules available. Add modules first.
                  </p>
                ) : (
                  <div className="grid gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-2">
                    {moduleList.map((m) => (
                      <label
                        key={m.id}
                        className="flex cursor-pointer items-center gap-2 text-sm text-slate-700"
                      >
                        <input
                          type="checkbox"
                          checked={form.moduleIds.includes(Number(m.id))}
                          onChange={() => toggleModule(m.id)}
                        />
                        {m.name}
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t bg-slate-50 px-6 py-4">
              <button
                type="button"
                className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700"
                onClick={closeModal}
              >
                Cancel
              </button>

              <button type="submit" className={button}>
                <Plus className="h-4 w-4" />
                {edit ? "Save changes" : "Create plan"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      <Table
        rows={q.data?.items || []}
        columns={[
          {
            label: "Plan",
            render: (r) => (
              <>
                <b>{r.name}</b>
                <div className="text-xs text-slate-500">{r.code}</div>
              </>
            ),
          },
          {
            label: "Monthly / annual",
            render: (r) =>
              `₹${r.monthlyPrice ?? "Custom"} / ₹${r.annualPrice ?? "Custom"}`,
          },
          {
            label: "Limits",
            render: (r) =>
              `${r.maxDoctors} doctors · ${r.maxEmployees} staff · ${r.maxBranches} branches`,
          },
          {
            label: "Modules",
            render: (r) =>
              (r.modules || []).map((x) => x.name).join(", ") || "None",
          },
          {
            label: "Status",
            render: (r) => (
              <div className="flex items-center gap-2">
                <StatusToggle active={r.status === "active"} label={`${r.name} plan`} onChange={() => a.run(() => api.setAdminPlanStatus(r.id, r.status === "active" ? "inactive" : "active"))} />
                <span className="text-xs font-semibold capitalize">{r.status}</span>
              </div>
            ),
          },
          {
            label: "Actions",
            render: (r) => (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  title="Edit plan"
                  aria-label={`Edit ${r.name}`}
                  className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
                  onClick={() => openEditModal(r)}
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  title="View plan"
                  aria-label={`View ${r.name}`}
                  className="rounded-lg p-2 text-primary-700 hover:bg-primary-50"
                  onClick={async () => {
                    try {
                      const result = await api.adminPlan(r.id);
                      const plan = result.data;
                      window.alert(`${plan.name} (${plan.code})\n${plan.description || "No description"}\nMonthly: ${plan.monthlyPrice ?? "Custom"} · Annual: ${plan.annualPrice ?? "Custom"}\nDoctors: ${plan.maxDoctors ?? "Unlimited"} · Employees: ${plan.maxEmployees ?? "Unlimited"} · Branches: ${plan.maxBranches ?? "Unlimited"}\nModules: ${(plan.modules || []).map((module) => module.name).join(", ") || "None"}`);
                    } catch (error) {
                      window.alert(error.response?.data?.message || error.message || "Could not load plan details");
                    }
                  }}
                >
                  <Eye className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  title="Delete plan"
                  aria-label={`Delete ${r.name}`}
                  className="rounded-lg p-2 text-rose-700 hover:bg-rose-50"
                  onClick={() => {
                    if (window.confirm(`Delete ${r.name}? Plans with subscription history cannot be deleted.`)) a.run(() => api.deleteAdminPlan(r.id));
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ),
          },
        ]}
      />
    </Page>
  );
}

// ======================================================
// PLATFORM MODULES
// ======================================================

export function PlatformModules() {
  const q = useLoad(() => api.adminModules({ limit: 100 }), []);
  const a = useAction(q.refresh);

  const initialForm = {
    code: "",
    name: "",
    description: "",
  };

  const [f, F] = useState(initialForm);
  const [showModal, setShowModal] = useState(false);

  function closeModal() {
    setShowModal(false);
    F({ ...initialForm });
  }

  async function createModule(e) {
    e.preventDefault();

    await a.run(async () => {
      await api.createAdminModule(f);
      closeModal();
    });
  }

  return (
    <Page
      title="Platform modules"
      description="Control feature catalog availability and plan entitlements."
      onRefresh={q.refresh}
      action={
        <button
          type="button"
          className={button}
          onClick={() => setShowModal(true)}
        >
          <Plus className="h-4 w-4" />
          Add module
        </button>
      }
    >
      <Alert error={q.error || a.error} />

      {showModal && (
        <Modal
          title="Add platform module"
          description="Create a feature that can be included in subscription plans."
          onClose={closeModal}
          maxWidth="max-w-xl"
        >
          <form onSubmit={createModule}>
            <div className="space-y-4 p-6">
              <label className="block text-sm font-medium text-slate-700">
                Module code *
                <input
                  className={input + " mt-1"}
                  placeholder="e.g. appointment_management"
                  value={f.code}
                  required
                  onChange={(e) =>
                    F((prev) => ({ ...prev, code: e.target.value }))
                  }
                />
              </label>

              <label className="block text-sm font-medium text-slate-700">
                Module name *
                <input
                  className={input + " mt-1"}
                  placeholder="e.g. Appointment Management"
                  value={f.name}
                  required
                  onChange={(e) =>
                    F((prev) => ({ ...prev, name: e.target.value }))
                  }
                />
              </label>

              <label className="block text-sm font-medium text-slate-700">
                Description
                <textarea
                  className={input + " mt-1"}
                  rows={3}
                  placeholder="Describe what this module provides"
                  value={f.description}
                  onChange={(e) =>
                    F((prev) => ({ ...prev, description: e.target.value }))
                  }
                />
              </label>
            </div>

            <div className="flex justify-end gap-3 border-t bg-slate-50 px-6 py-4">
              <button
                type="button"
                className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700"
                onClick={closeModal}
              >
                Cancel
              </button>

              <button type="submit" className={button}>
                <Plus className="h-4 w-4" />
                Add module
              </button>
            </div>
          </form>
        </Modal>
      )}

      <Table
        rows={q.data?.items || []}
        columns={[
          {
            label: "Module",
            render: (r) => (
              <>
                <b>{r.name}</b>
                <div className="text-xs text-slate-500">{r.code}</div>
              </>
            ),
          },
          { label: "Description", key: "description" },
          {
            label: "Included in plans",
            render: (r) =>
              (r.plans || []).map((p) => p.name).join(", ") || "No plans",
          },
          {
            label: "Availability",
            render: (r) => (
              <button
                type="button"
                onClick={() =>
                  a.run(() =>
                    api.setAdminModuleAvailability(r.id, !r.isAvailable)
                  )
                }
                className="rounded-full bg-slate-100 px-3 py-1"
              >
                {r.isAvailable ? "Available" : "Disabled"}
              </button>
            ),
          },
          {
            label: "Actions",
            render: (r) => (
              <div className="flex items-center gap-1">
                <button type="button" title="Edit module" aria-label={`Edit ${r.name}`} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100" onClick={() => {
                  const name = window.prompt("Module name", r.name);
                  if (name?.trim()) a.run(() => api.updateAdminModule(r.id, { name: name.trim(), description: r.description }));
                }}><Pencil className="h-4 w-4" /></button>
                <button type="button" title="Delete module" aria-label={`Delete ${r.name}`} className="rounded-lg p-2 text-rose-700 hover:bg-rose-50" onClick={() => {
                  if (window.confirm(`Delete ${r.name}? Modules assigned to plans cannot be deleted.`)) a.run(() => api.deleteAdminModule(r.id));
                }}><Trash2 className="h-4 w-4" /></button>
              </div>
            ),
          },
        ]}
      />
    </Page>
  );
}

 
// ======================================================
// SUBSCRIPTIONS
// ======================================================


export function Subscriptions() {
  const q = useLoad(() => api.adminSubscriptions({ limit: 100 }), []);
  const plans = useLoad(() => api.adminPlans({ limit: 100 }), []);
  const clinics = useLoad(() => api.adminClinics({ limit: 100 }), []);
  const a = useAction(q.refresh);

  const initialForm = {
    clinicId: "",
    planId: "",
    billingCycle: "monthly",
    startTrial: false,
  };

  const [f, F] = useState(initialForm);
  const [showModal, setShowModal] = useState(false);

  function closeModal() {
    setShowModal(false);
    F({ ...initialForm });
  }

  // Extract arrays from different possible API response formats.
  function extractList(response, possibleKeys, depth = 0) {
    if (depth > 5 || response == null) return [];

    if (Array.isArray(response)) return response;

    if (typeof response !== "object") return [];

    // Check common list properties.
    for (const key of possibleKeys) {
      if (Array.isArray(response[key])) {
        return response[key];
      }
    }

    // Check nested response objects.
    for (const key of ["data", "result", "response"]) {
      if (response[key] && typeof response[key] === "object") {
        const result = extractList(
          response[key],
          possibleKeys,
          depth + 1
        );

        if (result.length > 0) return result;
      }
    }

    return [];
  }

  const clinicList = extractList(clinics.data, [
    "items",
    "clinics",
    "rows",
    "records",
    "results",
  ]);

  const planList = extractList(plans.data, [
    "items",
    "plans",
    "rows",
    "records",
    "results",
  ]).filter((plan) => {
    return String(plan.status || "").toLowerCase() === "active";
  });

  // Exclude clinics that should not receive subscriptions.
  // Unknown status values are allowed so valid clinics are not
  // accidentally hidden because of different backend status names.
  const blockedStatuses = [
    "rejected",
    "declined",
    "suspended",
    "deleted",
    "inactive",
    "disabled",
    "pending",
    "pending_approval",
    "pending-approval",
    "awaiting_approval",
    "awaiting-approval",
  ];

  const availableClinics = clinicList.filter((clinic) => {
    const status = String(
      clinic.status ??
      clinic.approvalStatus ??
      clinic.registrationStatus ??
      ""
    )
      .trim()
      .toLowerCase();

    return !blockedStatuses.includes(status);
  });

  async function create(e) {
    e.preventDefault();

    if (!f.clinicId || !f.planId) return;

    await a.run(async () => {
      await api.createAdminSubscription({
        clinicId: Number(f.clinicId),
        planId: Number(f.planId),
        billingCycle: f.billingCycle,
        startTrial: Boolean(f.startTrial),
      });

      closeModal();
    });
  }

  async function refreshAll() {
    await Promise.all([
      q.refresh(),
      plans.refresh(),
      clinics.refresh(),
    ]);
  }

  return (
    <Page
      title="Subscriptions"
      description="Assign plans and manage trials, renewals and grace periods."
      onRefresh={refreshAll}
      action={
        <button
          type="button"
          className={button}
          onClick={() => {
            F({ ...initialForm });
            setShowModal(true);
            refreshAll();
          }}
        >
          <Plus className="h-4 w-4" />
          Assign plan
        </button>
      }
    >
      <Alert
        error={
          q.error ||
          plans.error ||
          clinics.error ||
          a.error
        }
      />

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
        Paid subscriptions stay pending until a real payment provider confirms
        payment. This platform has no payment gateway configured.
      </div>

      {showModal && (
        <Modal
          title="Assign subscription plan"
          description="Choose a clinic, subscription plan and billing cycle."
          onClose={closeModal}
          maxWidth="max-w-xl"
        >
          <form onSubmit={create}>
            <div className="space-y-4 p-6">
              {/* CLINIC SELECTION */}
              <label className="block text-sm font-medium text-slate-700">
                Clinic *

                <select
                  className={input + " mt-1"}
                  required
                  value={f.clinicId}
                  onChange={(e) =>
                    F((prev) => ({
                      ...prev,
                      clinicId: e.target.value,
                    }))
                  }
                  disabled={clinics.busy}
                >
                  <option value="">
                    {clinics.busy
                      ? "Loading clinics..."
                      : availableClinics.length
                        ? "Choose clinic"
                        : "No eligible clinics found"}
                  </option>

                  {availableClinics.map((clinic) => (
                    <option
                      key={clinic.id}
                      value={clinic.id}
                    >
                      {clinic.name || clinic.clinicName || `Clinic #${clinic.id}`}
                      {clinic.status ? ` (${clinic.status})` : ""}
                    </option>
                  ))}
                </select>

                {clinics.busy && (
                  <span className="mt-1 block text-xs text-slate-500">
                    Fetching clinics from the platform...
                  </span>
                )}

                {!clinics.busy && clinics.error && (
                  <span className="mt-1 block text-xs text-rose-600">
                    Failed to load clinics. Use Refresh to try again.
                  </span>
                )}

                {!clinics.busy &&
                  !clinics.error &&
                  availableClinics.length === 0 && (
                    <span className="mt-1 block text-xs text-amber-700">
                      No eligible clinics were returned. Check whether a
                      clinic has completed registration and approval.
                    </span>
                  )}

                {!clinics.busy && availableClinics.length > 0 && (
                  <span className="mt-1 block text-xs text-slate-500">
                    {availableClinics.length} clinic(s) available.
                  </span>
                )}
              </label>

              {/* PLAN SELECTION */}
              <label className="block text-sm font-medium text-slate-700">
                Subscription plan *

                <select
                  className={input + " mt-1"}
                  required
                  value={f.planId}
                  onChange={(e) =>
                    F((prev) => ({
                      ...prev,
                      planId: e.target.value,
                    }))
                  }
                  disabled={plans.busy}
                >
                  <option value="">
                    {plans.busy
                      ? "Loading plans..."
                      : planList.length
                        ? "Choose plan"
                        : "No active plans available"}
                  </option>

                  {planList.map((plan) => (
                    <option
                      key={plan.id}
                      value={plan.id}
                    >
                      {plan.name}
                      {plan.monthlyPrice != null
                        ? ` — ₹${plan.monthlyPrice}/month`
                        : ""}
                    </option>
                  ))}
                </select>

                {!plans.busy && planList.length === 0 && (
                  <span className="mt-1 block text-xs text-amber-700">
                    Create or activate a subscription plan first.
                  </span>
                )}
              </label>

              {/* BILLING CYCLE */}
              <label className="block text-sm font-medium text-slate-700">
                Billing cycle

                <select
                  className={input + " mt-1"}
                  value={f.billingCycle}
                  onChange={(e) =>
                    F((prev) => ({
                      ...prev,
                      billingCycle: e.target.value,
                    }))
                  }
                >
                  <option value="monthly">Monthly</option>
                  <option value="annual">Annual</option>
                </select>
              </label>

              {/* FREE TRIAL */}
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={f.startTrial}
                  onChange={(e) =>
                    F((prev) => ({
                      ...prev,
                      startTrial: e.target.checked,
                    }))
                  }
                />
                Start with a free trial
              </label>
            </div>

            {/* FOOTER */}
            <div className="flex justify-end gap-3 border-t bg-slate-50 px-6 py-4">
              <button
                type="button"
                className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700"
                onClick={closeModal}
              >
                Cancel
              </button>

              <button
                type="submit"
                className={button}
                disabled={
                  !f.clinicId ||
                  !f.planId ||
                  clinics.busy ||
                  plans.busy
                }
              >
                <Plus className="h-4 w-4" />
                Assign plan
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* SUBSCRIPTION LIST */}
      <Table
        rows={extractList(q.data, [
          "items",
          "subscriptions",
          "rows",
          "records",
          "results",
        ])}
        columns={[
          {
            label: "Clinic",
            render: (r) => r.clinic?.name || "—",
          },
          {
            label: "Plan",
            render: (r) => r.plan?.name || "—",
          },
          {
            label: "Cycle",
            key: "billingCycle",
          },
          {
            label: "Status",
            key: "status",
          },
          {
            label: "Term ends",
            render: (r) =>
              r.endsAt
                ? new Date(r.endsAt).toLocaleDateString()
                : "—",
          },
          {
            label: "Actions",
            render: (r) => (
              <div className="flex flex-wrap gap-2">
                {r.status !== "cancelled" && (
                  <button
                    type="button"
                    className="text-rose-700"
                    onClick={() =>
                      a.run(() =>
                        api.cancelAdminSubscription(r.id)
                      )
                    }
                  >
                    Cancel
                  </button>
                )}

                {["expired", "pending"].includes(r.status) && (
                  <button
                    type="button"
                    className="text-primary-700"
                    onClick={() =>
                      a.run(() =>
                        api.extendAdminSubscriptionGrace(r.id, 7)
                      )
                    }
                  >
                    +7 grace days
                  </button>
                )}

                {["active", "expired", "cancelled"].includes(r.status) && (
                  <button
                    type="button"
                    className="text-primary-700"
                    onClick={() =>
                      a.run(() =>
                        api.renewAdminSubscription(r.id)
                      )
                    }
                  >
                    Renew (pending)
                  </button>
                )}

                {["active", "trial"].includes(r.status) && (
                  <button
                    type="button"
                    className="text-primary-700"
                    onClick={async () => {
                      const choice = window.prompt(
                        `Choose a plan ID:\n${planList
                          .map((p) => `${p.id}: ${p.name}`)
                          .join("\n")}`
                      );

                      if (
                        choice &&
                        planList.some((p) => Number(p.id) === Number(choice))
                      ) {
                        await a.run(() =>
                          api.changeAdminSubscriptionPlan(
                            r.id,
                            Number(choice)
                          )
                        );
                      }
                    }}
                  >
                    Change plan
                  </button>
                )}

                <button
                  type="button"
                  className="text-primary-700"
                  onClick={async () => {
                    const start = window.prompt(
                      "Invoice period start (YYYY-MM-DD)"
                    );

                    if (!start) return;

                    const end = window.prompt(
                      "Invoice period end (YYYY-MM-DD)"
                    );

                    if (end) {
                      await a.run(() =>
                        api.issueAdminInvoice(r.id, {
                          periodStart: start,
                          periodEnd: end,
                        })
                      );
                    }
                  }}
                >
                  Issue invoice
                </button>
              </div>
            ),
          },
        ]}
      />
    </Page>
  );
}

// ======================================================
// FINANCE MANAGEMENT
// ======================================================

export function FinanceManagement() {
  const [tab, T] = useState("invoices");

  const q = useLoad(
    () =>
      tab === "invoices"
        ? api.adminInvoices({ limit: 100 })
        : api.adminPayments({ limit: 100 }),
    [tab]
  );

  return (
    <Page
      title="Payments & invoices"
      description="Review recorded transactions and issue invoices. Payment records reflect provider-confirmed results only."
      onRefresh={q.refresh}
    >
      <Alert error={q.error} />

      <div className="flex gap-2">
        {["invoices", "payments"].map((x) => (
          <button
            key={x}
            onClick={() => T(x)}
            className={
              (tab === x ? button : "rounded-xl border px-4 py-2") +
              " capitalize"
            }
          >
            {x}
          </button>
        ))}
      </div>

      {tab === "payments" ? (
        <Table
          empty="No payment transactions have been recorded."
          rows={q.data?.items || []}
          columns={[
            { label: "Clinic", render: (r) => r.clinic?.name },
            { label: "Amount", render: (r) => `${r.currency} ${r.amount}` },
            { label: "Status", key: "status" },
            { label: "Provider reference", key: "transactionReference" },
            {
              label: "Recorded",
              render: (r) => new Date(r.createdAt).toLocaleString(),
            },
          ]}
        />
      ) : (
        <Table
          rows={q.data?.items || []}
          columns={[
            { label: "Invoice", key: "invoiceNumber" },
            { label: "Clinic", render: (r) => r.clinic?.name },
            { label: "Total", render: (r) => `${r.currency} ${r.totalAmount}` },
            { label: "Due", key: "dueDate" },
            { label: "Status", key: "status" },
            {
              label: "Print",
              render: (r) => (
                <button
                  className="text-primary-700"
                  onClick={async () => {
                    const d = (await api.adminInvoice(r.id)).data;
                    const w = window.open("", "_blank", "width=800,height=700");

                    if (w) {
                      const doc = w.document;
                      doc.title = `Invoice ${d.invoiceNumber}`;

                      const root = doc.createElement("main");

                      for (const [tag, value] of [
                        ["h1", "ClinicSuite invoice"],
                        ["h2", d.invoiceNumber],
                        ["p", d.clinic?.name || ""],
                        ["p", `${d.currency} ${d.totalAmount}`],
                        ["p", `Status: ${d.status}`],
                      ]) {
                        const node = doc.createElement(tag);
                        node.textContent = value;
                        root.appendChild(node);
                      }

                      doc.body.appendChild(root);
                      w.focus();
                      w.print();
                    }
                  }}
                >
                  <Download className="inline h-4 w-4" /> Print
                </button>
              ),
            },
          ]}
        />
      )}
    </Page>
  );
}

// ======================================================
// BRANCH ADMINISTRATION
// ======================================================


export function BranchAdministration() {
  const q = useLoad(() => api.adminBranches({ limit: 100 }), []);
  const clinics = useLoad(() => api.adminClinics({ limit: 100 }), []);
  const a = useAction(q.refresh);

  const initialForm = {
    clinicId: "",
    branchCode: "",
    name: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    phone: "",
  };

  const [f, F] = useState(initialForm);
  const [showModal, setShowModal] = useState(false);
  const [editingBranch, setEditingBranch] = useState(null);

  // Support different API response formats.
  const clinicData = clinics.data;

  const clinicList = Array.isArray(clinicData)
    ? clinicData
    : clinicData?.items ??
      clinicData?.clinics ??
      clinicData?.data?.items ??
      clinicData?.data?.clinics ??
      [];

  // Show approved/active clinics.
  // If the API does not provide a status field, do not hide the clinic.
  const availableClinics = clinicList.filter((clinic) => {
    const status = String(clinic.status || "").toLowerCase();

    return (
      !status ||
      status === "active" ||
      status === "approved"
    );
  });

  function closeModal() {
    setShowModal(false);
    setEditingBranch(null);
    F({ ...initialForm });
  }

  function openEditModal(branch) {
    setEditingBranch(branch);
    F({ clinicId: String(branch.clinicId), branchCode: branch.branchCode || "", name: branch.name || "", address: branch.address || "", city: branch.city || "", state: branch.state || "", pincode: branch.postalCode || "", phone: (branch.phone || "").replace(/\D/g, "").slice(-10) });
    setShowModal(true);
  }

  function handlePhoneChange(value) {
    const digits = value.replace(/\D/g, "").slice(0, 10);

    F((prev) => ({
      ...prev,
      phone: digits,
    }));
  }

  function handlePincodeChange(value) {
    const digits = value.replace(/\D/g, "").slice(0, 6);

    F((prev) => ({
      ...prev,
      pincode: digits,
    }));
  }

  async function handleCreate(e) {
    e.preventDefault();

    if (!f.clinicId) {
      return;
    }

    if ((!editingBranch || f.phone) && !/^\d{10}$/.test(f.phone)) {
      return;
    }

    if ((!editingBranch || f.pincode) && !/^\d{6}$/.test(f.pincode)) {
      return;
    }

    if (!f.name.trim() || !f.branchCode.trim()) {
      return;
    }

    await a.run(async () => {
      const { pincode, ...formValues } = f;
      if (editingBranch) {
        await api.updateAdminBranch(editingBranch.id, {
          name: formValues.name.trim(),
          branchCode: formValues.branchCode.trim(),
          address: formValues.address.trim() || null,
          city: formValues.city.trim() || null,
          state: formValues.state.trim() || null,
          postalCode: pincode || null,
          phone: formValues.phone || null,
        });
      } else {
        await api.createAdminBranch({
          ...formValues,
          clinicId: Number(f.clinicId),
          branchCode: f.branchCode.trim(),
          name: f.name.trim(),
          postalCode: pincode,
          phone: f.phone,
        });
      }

      closeModal();
    });
  }

  const canCreate =
    Boolean(f.clinicId) &&
    Boolean(f.name.trim()) &&
    Boolean(f.branchCode.trim()) &&
    (editingBranch ? (!f.pincode || /^\d{6}$/.test(f.pincode)) : /^\d{6}$/.test(f.pincode)) &&
    (editingBranch ? (!f.phone || /^\d{10}$/.test(f.phone)) : /^\d{10}$/.test(f.phone));

  return (
    <Page
      title="Branch administration"
      description="View and manage branches across approved clinics."
      onRefresh={q.refresh}
      action={
        <button
          type="button"
          className={button}
          onClick={() => { setEditingBranch(null); F({ ...initialForm }); setShowModal(true); }}
        >
          <Plus className="h-4 w-4" />
          Create branch
        </button>
      }
    >
      <Alert error={q.error || clinics.error || a.error} />

      {/* CREATE BRANCH MODAL */}
      {showModal && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              closeModal();
            }
          }}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="branch-modal-title"
          >
            {/* HEADER */}
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <div>
                <h2
                  id="branch-modal-title"
                  className="text-lg font-bold text-slate-900"
                >
                  {editingBranch ? "Edit branch details" : "Create branch"}
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  {editingBranch ? "Update the branch contact and location details." : "Add a new branch to an approved clinic."}
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* FORM */}
            <form onSubmit={handleCreate}>
              <div className="grid gap-4 p-6 sm:grid-cols-2">

                {/* CLINIC DROPDOWN */}
                <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                  Select clinic *

                  <select
                    className={input + " mt-1"}
                    required
                    value={f.clinicId}
                    onChange={(e) =>
                      F((prev) => ({
                        ...prev,
                        clinicId: e.target.value,
                      }))
                    }
                    disabled={Boolean(editingBranch) || clinics.busy || availableClinics.length === 0}
                  >
                    <option value="">
                      {clinics.busy
                        ? "Loading clinics..."
                        : availableClinics.length === 0
                          ? "No approved clinics available"
                          : "Select a clinic"}
                    </option>

                    {availableClinics.map((clinic) => (
                      <option
                        key={clinic.id}
                        value={clinic.id}
                      >
                        {clinic.name} (ID: {clinic.id})
                      </option>
                    ))}
                  </select>

                  {!clinics.busy && clinics.error && (
                    <span className="mt-1 block text-xs text-rose-600">
                      Could not load clinics. Please refresh and try again.
                    </span>
                  )}

                  {!clinics.busy &&
                    !clinics.error &&
                    availableClinics.length === 0 && (
                      <span className="mt-1 block text-xs text-amber-700">
                        No eligible clinics were returned by the server.
                        Check clinic registration and approval status.
                      </span>
                    )}

                  {availableClinics.length > 0 && (
                    <span className="mt-1 block text-xs text-slate-500">
                      {availableClinics.length} eligible clinic(s) available.
                    </span>
                  )}
                </label>

                {/* BRANCH CODE */}
                <label className="text-sm font-medium text-slate-700">
                  Branch code *

                  <input
                    className={input + " mt-1"}
                    placeholder="e.g. BR-001"
                    required
                    value={f.branchCode}
                    onChange={(e) =>
                      F((prev) => ({
                        ...prev,
                        branchCode: e.target.value,
                      }))
                    }
                  />
                </label>

                {/* BRANCH NAME */}
                <label className="text-sm font-medium text-slate-700">
                  Branch name *

                  <input
                    className={input + " mt-1"}
                    placeholder="e.g. Main Branch"
                    required
                    value={f.name}
                    onChange={(e) =>
                      F((prev) => ({
                        ...prev,
                        name: e.target.value,
                      }))
                    }
                  />
                </label>

                {/* ADDRESS */}
                <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                  Address

                  <input
                    className={input + " mt-1"}
                    placeholder="Enter complete address"
                    value={f.address}
                    onChange={(e) =>
                      F((prev) => ({
                        ...prev,
                        address: e.target.value,
                      }))
                    }
                  />
                </label>

                {/* CITY */}
                <label className="text-sm font-medium text-slate-700">
                  City

                  <input
                    className={input + " mt-1"}
                    placeholder="Enter city"
                    value={f.city}
                    onChange={(e) =>
                      F((prev) => ({
                        ...prev,
                        city: e.target.value,
                      }))
                    }
                  />
                </label>

                {/* STATE */}
                <label className="text-sm font-medium text-slate-700">
                  State

                  <input
                    className={input + " mt-1"}
                    placeholder="Enter state"
                    value={f.state}
                    onChange={(e) =>
                      F((prev) => ({
                        ...prev,
                        state: e.target.value,
                      }))
                    }
                  />
                </label>

                {/* PINCODE */}
                <label className="text-sm font-medium text-slate-700">
                  Pincode{!editingBranch && " *"}

                  <input
                    className={input + " mt-1"}
                    type="text"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    placeholder="Enter 6-digit pincode"
                    value={f.pincode}
                    onChange={(e) =>
                      handlePincodeChange(e.target.value)
                    }
                    maxLength={6}
                    pattern="[0-9]{6}"
                    title="Enter exactly 6 digits."
                    required={!editingBranch}
                  />

                  <span className="mt-1 block text-xs text-slate-500">
                    {f.pincode.length}/6 digits
                  </span>

                  {f.pincode.length > 0 &&
                    f.pincode.length !== 6 && (
                      <span className="mt-1 block text-xs text-rose-600">
                        Please enter exactly 6 digits.
                      </span>
                    )}
                </label>

                {/* MOBILE */}
                <label className="text-sm font-medium text-slate-700">
                  Mobile number{!editingBranch && " *"}

                  <input
                    className={input + " mt-1"}
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    placeholder="Enter 10-digit mobile number"
                    value={f.phone}
                    onChange={(e) =>
                      handlePhoneChange(e.target.value)
                    }
                    maxLength={10}
                    pattern="[0-9]{10}"
                    title="Enter exactly 10 digits."
                    required={!editingBranch}
                  />

                  <span className="mt-1 block text-xs text-slate-500">
                    {f.phone.length}/10 digits
                  </span>

                  {f.phone.length > 0 &&
                    f.phone.length !== 10 && (
                      <span className="mt-1 block text-xs text-rose-600">
                        Please enter exactly 10 digits.
                      </span>
                    )}
                </label>
              </div>

              {/* FOOTER */}
              <div className="flex flex-wrap justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
                <button
                  type="button"
                  className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                  onClick={closeModal}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className={button}
                  disabled={!canCreate}
                >
                  {editingBranch ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  {editingBranch ? "Save branch" : "Create branch"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BRANCH LIST */}
      <Table
        rows={q.data?.items || q.data?.branches || []}
        columns={[
          {
            label: "Branch",
            render: (r) => (
              <>
                <b>{r.name}</b>
                <div className="text-xs text-slate-500">
                  {r.branchCode}
                </div>
              </>
            ),
          },
          {
            label: "Clinic",
            render: (r) => r.clinic?.name || "—",
          },
          {
            label: "Location",
            render: (r) => (
              <div>
                <div>
                  {[r.city, r.state].filter(Boolean).join(", ") || "—"}
                </div>
                <div className="text-xs text-slate-500">
                  {r.postalCode ? `PIN: ${r.postalCode}` : "No pincode"}
                </div>
              </div>
            ),
          },
          {
            label: "Mobile",
            render: (r) => r.phone || "—",
          },
          {
            label: "Patients / visits",
            render: (r) =>
              `${r.counts?.patients || 0} / ${
                r.counts?.appointments || 0
              }`,
          },
          {
            label: "Status",
            render: (r) => (
              <div className="flex items-center gap-2">
                <StatusToggle active={r.status === "active"} label={`${r.name} branch`} onChange={() => a.run(() => api.setAdminBranchStatus(r.id, r.status === "active" ? "inactive" : "active"))} />
                <span className="text-xs font-semibold capitalize">{r.status}</span>
              </div>
            ),
          },
          {
            label: "Actions",
            render: (r) => (
              <div className="flex items-center gap-1">
                <button type="button" title="Edit branch" aria-label={`Edit ${r.name}`} className="rounded-lg p-2 text-slate-600 hover:bg-slate-100" onClick={() => openEditModal(r)}><Pencil className="h-4 w-4" /></button>
                <button type="button" title="View branch" aria-label={`View ${r.name}`} className="rounded-lg p-2 text-primary-700 hover:bg-primary-50" onClick={async () => {
                  try {
                    const result = await api.adminBranch(r.id);
                    const detail = result.data;
                    window.alert(`${detail.name}\n${detail.clinic?.name || ""}\n${detail.address || ""}\n${[detail.city, detail.state, detail.postalCode].filter(Boolean).join(", ")}\nPatients: ${detail.counts?.patients ?? 0} · Appointments: ${detail.counts?.appointments ?? 0}`);
                  } catch (error) { window.alert(error.response?.data?.message || error.message || "Could not load branch details"); }
                }}><Eye className="h-4 w-4" /></button>
                <button type="button" title="Delete branch" aria-label={`Delete ${r.name}`} className="rounded-lg p-2 text-rose-700 hover:bg-rose-50" onClick={() => {
                  if (window.confirm(`Delete ${r.name}? Branches linked to staff, patients, appointments, or schedules cannot be deleted.`)) a.run(() => api.deleteAdminBranch(r.id));
                }}><Trash2 className="h-4 w-4" /></button>
              </div>
            ),
          },
        ]}
      />
    </Page>
  );
}

// ======================================================
// PLATFORM REPORTS
// ======================================================

export function PlatformReports() {
  const q = useLoad(() => api.adminPlatformReports({}), []);
  const s = q.data?.summary || {};

  const fields = [
    ["Total clinics", s.totalClinics],
    ["New clinics in range", s.newClinics],
    ["Users", s.totalUsers],
    ["Patients", s.totalPatients],
    ["Branches", s.totalBranches],
    ["Active subscriptions", s.activeSubscriptions],
    ["Successful payments", s.successfulPaymentCount],
    ["Recognized revenue", `₹${s.recognizedRevenue || 0}`],
    ["Issued invoices", s.issuedInvoiceCount],
  ];

  return (
    <Page
      title="Reports & analytics"
      description="Platform-wide operational and billing metrics from current records."
      onRefresh={q.refresh}
    >
      <Alert error={q.error} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {fields.map(([label, value]) => (
          <div className={card} key={label}>
            <p className="text-sm text-slate-500">{label}</p>
            <p className="mt-2 text-2xl font-bold">
              {value ?? "—"}
            </p>
          </div>
        ))}
      </div>

      <Table
        rows={q.data?.planDistribution || []}
        columns={[
          { label: "Plan", key: "name" },
          { label: "Subscriptions", key: "count" },
        ]}
      />
    </Page>
  );
}

// ======================================================
// AUDIT LOGS
// ======================================================

export function AuditLogs() {
  const [action, S] = useState("");

  const q = useLoad(
    () =>
      api.adminAuditLogs({
        action: action || undefined,
        limit: 100,
      }),
    [action]
  );

  return (
    <Page
      title="Audit logs"
      description="Read-only record of administrative and platform activity."
      onRefresh={q.refresh}
    >
      <Alert error={q.error} />

      <div className={card}>
        <label className="relative block">
          <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />

          <input
            className={input + " pl-9"}
            placeholder="Filter by action"
            value={action}
            onChange={(e) => S(e.target.value)}
          />
        </label>
      </div>

      <Table
        rows={q.data?.items || []}
        columns={[
          {
            label: "When",
            render: (r) => new Date(r.createdAt).toLocaleString(),
          },
          { label: "Action", key: "action" },
          { label: "Actor", render: (r) => r.user?.name || "System" },
          { label: "Clinic", render: (r) => r.clinic?.name || "Platform" },
          {
            label: "Entity",
            render: (r) => `${r.entityType || ""} ${r.entityId || ""}`,
          },
        ]}
      />
    </Page>
  );
}

// ======================================================
// SUPPORT MANAGEMENT
// ======================================================

export function SupportManagement() {
  const q = useLoad(() => api.adminSupportTickets({ limit: 100 }), []);
  const a = useAction(q.refresh);

  const [selected, S] = useState(null);
  const [reply, R] = useState("");

  async function open(id) {
    const x = await api.adminSupportTicket(id);
    S(x.data || x);
  }

  return (
    <Page
      title="Support management"
      description="Respond to clinic requests and track issue status."
      onRefresh={q.refresh}
    >
      <Alert error={q.error || a.error} />

      <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
        <Table
          rows={q.data?.items || []}
          columns={[
            {
              label: "Ticket",
              render: (r) => (
                <button
                  className="text-left font-semibold text-primary-700"
                  onClick={() => open(r.id)}
                >
                  {r.subject}
                </button>
              ),
            },
            { label: "Clinic", render: (r) => r.clinic?.name },
            { label: "Priority", key: "priority" },
            { label: "Status", key: "status" },
          ]}
        />

        <div className={card}>
          {selected ? (
            <>
              <h2 className="text-lg font-bold">{selected.subject}</h2>

              <p className="text-sm text-slate-500">
                {selected.clinic?.name} · {selected.status}
              </p>

              <div className="my-4 max-h-80 space-y-3 overflow-auto">
                {(selected.replies || []).map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl bg-slate-50 p-3 text-sm"
                  >
                    <b>{m.author?.name || "Support"}</b>
                    <p>{m.body}</p>
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();

                  a.run(async () => {
                    await api.replyAdminSupportTicket(selected.id, {
                      body: reply,
                    });

                    R("");
                    await open(selected.id);
                  });
                }}
              >
                <textarea
                  className={input}
                  required
                  value={reply}
                  onChange={(e) => R(e.target.value)}
                  placeholder="Reply to clinic"
                />

                <div className="mt-2 flex gap-2">
                  <button className={button}>Send reply</button>

                  <button
                    type="button"
                    className="rounded-xl border px-4"
                    onClick={() =>
                      a.run(() =>
                        api.updateAdminSupportTicket(selected.id, {
                          status: "in_progress",
                        })
                      )
                    }
                  >
                    In progress
                  </button>

                  <button
                    type="button"
                    className="rounded-xl border px-4"
                    onClick={() =>
                      a.run(() =>
                        api.updateAdminSupportTicket(selected.id, {
                          status: "resolved",
                        })
                      )
                    }
                  >
                    Resolve
                  </button>
                </div>
              </form>
            </>
          ) : (
            <p className="text-sm text-slate-500">
              Select a support ticket to view and reply.
            </p>
          )}
        </div>
      </div>
    </Page>
  );
}

// ======================================================
// CLINIC SUPPORT
// ======================================================


export function ClinicSupport() {
  const q = useLoad(
    () => api.clinicSupportTickets({ limit: 100 }),
    []
  );

  const a = useAction(q.refresh);

  const initialForm = {
    subject: "",
    priority: "normal",
    description: "",
  };

  const [f, F] = useState(initialForm);
  const [ticket, T] = useState(null);
  const [reply, R] = useState("");
  const [showModal, setShowModal] = useState(false);

  function openCreateModal() {
    F({ ...initialForm });
    setShowModal(true);
  }

  function closeCreateModal() {
    if (a.error) {
      // Keep the form available so the user can correct or retry.
    }
    setShowModal(false);
  }

  async function openTicket(id) {
    const result = await api.clinicSupportTicket(id);
    T(result.data || result);
    R("");
  }

  async function handleSubmit(e) {
    e.preventDefault();

    await a.run(async () => {
      await api.createClinicSupportTicket({
        subject: f.subject.trim(),
        priority: f.priority,
        description: f.description.trim(),
      });

      F({ ...initialForm });
      setShowModal(false);
      T(null);
      R("");
    });
  }

  async function handleReply(e) {
    e.preventDefault();

    if (!ticket || !reply.trim()) return;

    await a.run(async () => {
      await api.replyClinicSupportTicket(ticket.id, {
        body: reply.trim(),
      });

      await openTicket(ticket.id);
    });
  }

  const requests = q.data?.items || [];

  return (
    <Page
      title="Support"
      description="Contact ClinicSuite support and track your requests."
      onRefresh={q.refresh}
      refreshing={q.busy}
      action={
        <button
          type="button"
          onClick={openCreateModal}
          className={button}
        >
          <Plus className="h-4 w-4" />
          Submit request
        </button>
      }
    >
      <Alert error={q.error || a.error} />

      {/* CREATE SUPPORT REQUEST POPUP */}
      {showModal && (
        <Modal
          title="Create a support request"
          description="Describe the issue and our support team will get back to you."
          onClose={closeCreateModal}
          maxWidth="max-w-xl"
        >
          <form onSubmit={handleSubmit}>
            <div className="space-y-5 p-6">

              <label className="block text-sm font-semibold text-slate-700">
                Subject *
                <input
                  className={input + " mt-2"}
                  placeholder="e.g. Unable to book an appointment"
                  value={f.subject}
                  onChange={(e) =>
                    F((prev) => ({
                      ...prev,
                      subject: e.target.value,
                    }))
                  }
                  required
                  maxLength={200}
                />
              </label>

              <label className="block text-sm font-semibold text-slate-700">
                Priority

                <select
                  className={input + " mt-2"}
                  value={f.priority}
                  onChange={(e) =>
                    F((prev) => ({
                      ...prev,
                      priority: e.target.value,
                    }))
                  }
                >
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </label>

              <label className="block text-sm font-semibold text-slate-700">
                Description *
                <textarea
                  className={input + " mt-2"}
                  rows={5}
                  placeholder="Explain your issue in detail..."
                  value={f.description}
                  onChange={(e) =>
                    F((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  required
                  maxLength={5000}
                />
              </label>

              <p className="text-xs text-slate-500">
                Please provide enough details to help our support
                team understand and resolve your issue.
              </p>
            </div>

            <div className="flex justify-end gap-3 border-t bg-slate-50 px-6 py-4">
              <button
                type="button"
                onClick={closeCreateModal}
                className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>

              <button
                type="submit"
                className={button}
                disabled={!f.subject.trim() || !f.description.trim()}
              >
                <Plus className="h-4 w-4" />
                Submit request
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* SUPPORT REQUESTS AND CONVERSATION */}
      <div className="grid w-full min-w-0 gap-5 xl:grid-cols-2">

        {/* YOUR REQUESTS */}
        <div className={card + " min-w-0"}>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Your requests
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                View and track your support tickets.
              </p>
            </div>

            <span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-700">
              {requests.length} requests
            </span>
          </div>

          {q.busy && requests.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              <RefreshCw className="mx-auto mb-3 h-6 w-6 animate-spin" />
              Loading your requests...
            </div>
          ) : requests.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 px-4 py-12 text-center">
              <ShieldCheck className="mx-auto mb-3 h-9 w-9 text-slate-400" />

              <h3 className="font-semibold text-slate-700">
                No support requests yet
              </h3>

              <p className="mt-1 text-sm text-slate-500">
                Click Submit request to contact ClinicSuite support.
              </p>

              <button
                type="button"
                onClick={openCreateModal}
                className="mt-4 text-sm font-semibold text-primary-700 hover:underline"
              >
                Create your first request
              </button>
            </div>
          ) : (
            <div className="max-h-[650px] space-y-3 overflow-y-auto pr-1">
              {requests.map((x) => {
                const active = ticket?.id === x.id;

                return (
                  <button
                    key={x.id}
                    type="button"
                    onClick={() => {
                      a.run(() => openTicket(x.id));
                    }}
                    className={`block w-full rounded-xl border p-4 text-left transition ${
                      active
                        ? "border-primary-500 bg-primary-50"
                        : "border-slate-200 bg-white hover:border-primary-300 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="break-words font-semibold text-slate-900">
                          {x.subject}
                        </h3>

                        <p className="mt-1 text-xs text-slate-500">
                          Ticket #{x.id}
                        </p>
                      </div>

                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold capitalize text-slate-700">
                        {(x.status || "open").replace(/_/g, " ")}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span>
                        Priority:{" "}
                        <strong className="capitalize text-slate-700">
                          {x.priority || "normal"}
                        </strong>
                      </span>

                      {x.createdAt && (
                        <span>
                          {new Date(x.createdAt).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* TICKET CONVERSATION */}
        <div className={card + " flex min-w-0 flex-col"}>
          {ticket ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="break-words text-lg font-bold text-slate-900">
                    {ticket.subject}
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Ticket #{ticket.id}
                  </p>
                </div>

                <span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold capitalize text-primary-700">
                  {(ticket.status || "open").replace(/_/g, " ")}
                </span>
              </div>

              <div className="my-4 max-h-[400px] flex-1 space-y-3 overflow-y-auto">
                {ticket.description && (
                  <div className="rounded-xl bg-slate-50 p-4">
                    <p className="mb-2 text-xs font-semibold text-slate-500">
                      YOUR REQUEST
                    </p>

                    <p className="whitespace-pre-wrap text-sm text-slate-700">
                      {ticket.description}
                    </p>
                  </div>
                )}

                {(ticket.replies || [])
                  .filter((r) => !r.isInternal)
                  .map((r) => (
                    <div
                      key={r.id}
                      className="rounded-xl border border-slate-200 p-4"
                    >
                      <p className="mb-2 text-xs font-semibold text-primary-700">
                        {r.author?.name || "Support team"}
                      </p>

                      <p className="whitespace-pre-wrap text-sm text-slate-700">
                        {r.body}
                      </p>

                      {r.createdAt && (
                        <p className="mt-2 text-xs text-slate-400">
                          {new Date(r.createdAt).toLocaleString()}
                        </p>
                      )}
                    </div>
                  ))}

                {(ticket.replies || []).filter(
                  (r) => !r.isInternal
                ).length === 0 && (
                  <p className="py-8 text-center text-sm text-slate-500">
                    No replies yet. Our support team will respond here.
                  </p>
                )}
              </div>

              {ticket.status !== "resolved" &&
                ticket.status !== "closed" && (
                  <form
                    onSubmit={handleReply}
                    className="border-t border-slate-200 pt-4"
                  >
                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                      Reply to support
                    </label>

                    <textarea
                      className={input}
                      rows={3}
                      placeholder="Write your message..."
                      value={reply}
                      onChange={(e) => R(e.target.value)}
                      required
                    />

                    <div className="mt-3 flex justify-end">
                      <button
                        type="submit"
                        className={button}
                        disabled={!reply.trim()}
                      >
                        Send reply
                      </button>
                    </div>
                  </form>
                )}

              {(ticket.status === "resolved" ||
                ticket.status === "closed") && (
                <div className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
                  This support request is {ticket.status}. Replies are disabled.
                </div>
              )}
            </>
          ) : (
            <div className="flex min-h-[350px] flex-col items-center justify-center text-center">
              <MessageCircle className="mb-4 h-10 w-10 text-slate-300" />

              <h3 className="font-semibold text-slate-700">
                Support conversation
              </h3>

              <p className="mt-2 max-w-xs text-sm text-slate-500">
                Select a request from the list to view its details and
                communicate with the ClinicSuite support team.
              </p>
            </div>
          )}
        </div>
      </div>
    </Page>
  );
}

