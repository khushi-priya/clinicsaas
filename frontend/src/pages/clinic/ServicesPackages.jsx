// import { useEffect, useMemo, useState } from "react";
// import { Plus, Save, Tag } from "lucide-react";
// import Button from "../../components/common/Button";
// import ErrorMessage from "../../components/common/ErrorMessage";
// import LoadingSpinner from "../../components/common/LoadingSpinner";
// import SuccessMessage from "../../components/common/SuccessMessage";
// import { usePermissions } from "../../hooks/usePermissions";
// import { clinicService } from "../../services/clinicService";
// import { errorMessage } from "../../services/api";

// const blankService = {
//   name: "",
//   description: "",
//   category: "",
//   price: "",
//   specialities: "",
//   branchIds: [],
//   status: "active",
// };
// const blankPackage = {
//   name: "",
//   description: "",
//   price: "",
//   validityDays: 30,
//   usageLimit: "",
//   branchIds: [],
//   services: [],
//   status: "active",
// };

// export default function ServicesPackages() {
//   const { can } = usePermissions();
//   const editable = can("services.manage");
//   const [tab, setTab] = useState("services");
//   const [services, setServices] = useState([]);
//   const [packages, setPackages] = useState([]);
//   const [branches, setBranches] = useState([]);
//   const [form, setForm] = useState(blankService);
//   const [editing, setEditing] = useState(null);
//   const [packageForm, setPackageForm] = useState(blankPackage);
//   const [packageEditing, setPackageEditing] = useState(null);
//   const [loading, setLoading] = useState(true);
//   const [saving, setSaving] = useState(false);
//   const [error, setError] = useState("");
//   const [notice, setNotice] = useState("");
//   const activeBranches = useMemo(
//     () => branches.filter((b) => b.status === "active"),
//     [branches],
//   );
//   const refresh = async () => {
//     setLoading(true);
//     setError("");
//     try {
//       const [s, p, b] = await Promise.all([
//         clinicService.services({ limit: 100 }),
//         clinicService.packages({ limit: 100 }),
//         clinicService.branches(),
//       ]);
//       setServices(s.data.items);
//       setPackages(p.data.items);
//       setBranches(b.data.branches);
//     } catch (e) {
//       setError(errorMessage(e));
//     } finally {
//       setLoading(false);
//     }
//   };
//   useEffect(() => {
//     refresh();
//   }, []);
//   const beginService = (item = null) => {
//     setEditing(item?.id || null);
//     setForm(
//       item
//         ? {
//             ...item,
//             price: String(item.price),
//             specialities: item.specialities.join(", "),
//             branchIds: item.branches.map((b) => b.id),
//           }
//         : { ...blankService, branchIds: activeBranches.map((b) => b.id) },
//     );
//     setNotice("");
//   };
//   const saveService = async (e) => {
//     e.preventDefault();
//     setSaving(true);
//     setError("");
//     setNotice("");
//     try {
//       const body = {
//         ...form,
//         price: Number(form.price),
//         specialities: form.specialities
//           .split(",")
//           .map((x) => x.trim())
//           .filter(Boolean),
//         branchIds: form.branchIds.map(Number),
//       };
//       if (editing) await clinicService.updateService(editing, body);
//       else await clinicService.createService(body);
//       setNotice(editing ? "Service updated." : "Service created.");
//       setForm({ ...blankService, branchIds: activeBranches.map((b) => b.id) });
//       setEditing(null);
//       await refresh();
//     } catch (err) {
//       setError(errorMessage(err));
//     } finally {
//       setSaving(false);
//     }
//   };
//   const beginPackage = (item = null) => {
//     setPackageEditing(item?.id || null);
//     setPackageForm(
//       item
//         ? {
//             ...item,
//             price: String(item.price),
//             usageLimit: item.usageLimit ?? "",
//             branchIds: item.branches.map((b) => b.id),
//             services: item.services.map(({ id, quantity }) => ({
//               serviceId: id,
//               quantity,
//             })),
//           }
//         : { ...blankPackage, branchIds: activeBranches.map((b) => b.id) },
//     );
//     setNotice("");
//   };
//   const savePackage = async (e) => {
//     e.preventDefault();
//     setSaving(true);
//     setError("");
//     setNotice("");
//     try {
//       const body = {
//         ...packageForm,
//         price: Number(packageForm.price),
//         validityDays: Number(packageForm.validityDays),
//         usageLimit:
//           packageForm.usageLimit === "" ? null : Number(packageForm.usageLimit),
//         branchIds: packageForm.branchIds.map(Number),
//         services: packageForm.services.map((x) => ({
//           serviceId: Number(x.serviceId),
//           quantity: Number(x.quantity),
//         })),
//       };
//       if (packageEditing)
//         await clinicService.updatePackage(packageEditing, body);
//       else await clinicService.createPackage(body);
//       setNotice(packageEditing ? "Package updated." : "Package created.");
//       setPackageForm({
//         ...blankPackage,
//         branchIds: activeBranches.map((b) => b.id),
//       });
//       setPackageEditing(null);
//       await refresh();
//     } catch (err) {
//       setError(errorMessage(err));
//     } finally {
//       setSaving(false);
//     }
//   };
//   const toggleBranch = (current, set, id) =>
//     set(
//       current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
//     );
//   if (loading) return <LoadingSpinner />;
//   return (
//     <div className="mx-auto max-w-6xl space-y-6">
//       <header>
//         <div className="flex items-center gap-2">
//           <Tag className="h-6 w-6 text-primary-700" />
//           <h1 className="text-2xl font-semibold text-slate-900">
//             Services & Packages
//           </h1>
//         </div>
//         <p className="mt-1 text-sm text-slate-500">
//           Manage catalog entries and branch availability. These entries do not
//           create consultations, invoices, or payments.
//         </p>
//       </header>
//       <ErrorMessage>{error}</ErrorMessage>
//       <SuccessMessage>{notice}</SuccessMessage>
//       <div className="flex gap-2 border-b border-slate-200">
//         <button
//           className={`px-4 py-2 text-sm ${tab === "services" ? "border-b-2 border-primary-700 font-semibold text-primary-700" : "text-slate-600"}`}
//           onClick={() => setTab("services")}
//         >
//           Services ({services.length})
//         </button>
//         <button
//           className={`px-4 py-2 text-sm ${tab === "packages" ? "border-b-2 border-primary-700 font-semibold text-primary-700" : "text-slate-600"}`}
//           onClick={() => setTab("packages")}
//         >
//           Packages ({packages.length})
//         </button>
//       </div>
//       {tab === "services" ? (
//         <>
//           <div className="flex justify-end">
//             {editable && (
//               <Button icon={Plus} onClick={() => beginService()}>
//                 Add service
//               </Button>
//             )}
//           </div>
//           {editable && (
//             <form
//               onSubmit={saveService}
//               className="card grid gap-4 p-5 sm:grid-cols-2"
//             >
//               <h2 className="font-semibold sm:col-span-2">
//                 {editing ? "Edit service" : "New service"}
//               </h2>
//               <input
//                 className="field"
//                 placeholder="Service name"
//                 required
//                 maxLength={150}
//                 value={form.name}
//                 onChange={(e) => setForm({ ...form, name: e.target.value })}
//               />
//               <input
//                 className="field"
//                 placeholder="Category"
//                 value={form.category || ""}
//                 onChange={(e) => setForm({ ...form, category: e.target.value })}
//               />
//               <input
//                 className="field"
//                 type="number"
//                 min="0"
//                 step="0.01"
//                 placeholder="Price"
//                 required
//                 value={form.price}
//                 onChange={(e) => setForm({ ...form, price: e.target.value })}
//               />
//               <input
//                 className="field"
//                 placeholder="Relevant specialities (comma separated)"
//                 value={form.specialities}
//                 onChange={(e) =>
//                   setForm({ ...form, specialities: e.target.value })
//                 }
//               />
//               <textarea
//                 className="field sm:col-span-2"
//                 placeholder="Description"
//                 value={form.description || ""}
//                 onChange={(e) =>
//                   setForm({ ...form, description: e.target.value })
//                 }
//               />
//               <fieldset className="sm:col-span-2">
//                 <legend className="mb-2 text-sm font-medium">
//                   Available at
//                 </legend>
//                 <div className="flex flex-wrap gap-4">
//                   {activeBranches.map((b) => (
//                     <label
//                       key={b.id}
//                       className="flex items-center gap-2 text-sm"
//                     >
//                       <input
//                         type="checkbox"
//                         checked={form.branchIds.includes(b.id)}
//                         onChange={() =>
//                           toggleBranch(
//                             form.branchIds,
//                             (branchIds) => setForm({ ...form, branchIds }),
//                             b.id,
//                           )
//                         }
//                       />
//                       {b.name}
//                     </label>
//                   ))}
//                 </div>
//               </fieldset>
//               <div className="flex justify-end gap-2 sm:col-span-2">
//                 <Button
//                   type="button"
//                   variant="secondary"
//                   onClick={() => beginService()}
//                 >
//                   Clear
//                 </Button>
//                 <Button type="submit" loading={saving} icon={Save}>
//                   {editing ? "Save service" : "Create service"}
//                 </Button>
//               </div>
//             </form>
//           )}
//           <div className="card divide-y divide-slate-100">
//             {services.length ? (
//               services.map((item) => (
//                 <div
//                   key={item.id}
//                   className="flex flex-wrap items-center justify-between gap-3 p-4"
//                 >
//                   <div>
//                     <h3 className="font-medium text-slate-900">
//                       {item.name}{" "}
//                       <span
//                         className={`ml-2 rounded-full px-2 py-0.5 text-xs ${item.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}
//                       >
//                         {item.status}
//                       </span>
//                     </h3>
//                     <p className="mt-1 text-sm text-slate-500">
//                       {item.category || "Uncategorized"} ·{" "}
//                       {item.branches.map((b) => b.name).join(", ")} ·{" "}
//                       {item.specialities.join(", ") || "No speciality"}
//                     </p>
//                     <p className="mt-1 text-sm font-medium">
//                       {item.price.toFixed(2)}
//                     </p>
//                   </div>
//                   {editable && (
//                     <div className="flex gap-2">
//                       <Button
//                         variant="secondary"
//                         onClick={() => beginService(item)}
//                       >
//                         Edit
//                       </Button>
//                       <Button
//                         variant="secondary"
//                         onClick={async () => {
//                           try {
//                             await clinicService.setServiceStatus(
//                               item.id,
//                               item.status === "active" ? "inactive" : "active",
//                             );
//                             await refresh();
//                           } catch (e) {
//                             setError(errorMessage(e));
//                           }
//                         }}
//                       >
//                         {item.status === "active" ? "Deactivate" : "Activate"}
//                       </Button>
//                     </div>
//                   )}
//                 </div>
//               ))
//             ) : (
//               <p className="p-6 text-sm text-slate-500">
//                 No services have been configured.
//               </p>
//             )}
//           </div>
//         </>
//       ) : (
//         <>
//           <div className="flex justify-end">
//             {editable && (
//               <Button icon={Plus} onClick={() => beginPackage()}>
//                 Add package
//               </Button>
//             )}
//           </div>
//           {editable && (
//             <form
//               onSubmit={savePackage}
//               className="card grid gap-4 p-5 sm:grid-cols-2"
//             >
//               <h2 className="font-semibold sm:col-span-2">
//                 {packageEditing ? "Edit package" : "New package"}
//               </h2>
//               <input
//                 className="field"
//                 placeholder="Package name"
//                 required
//                 maxLength={150}
//                 value={packageForm.name}
//                 onChange={(e) =>
//                   setPackageForm({ ...packageForm, name: e.target.value })
//                 }
//               />
//               <input
//                 className="field"
//                 type="number"
//                 min="0"
//                 step="0.01"
//                 placeholder="Package price"
//                 required
//                 value={packageForm.price}
//                 onChange={(e) =>
//                   setPackageForm({ ...packageForm, price: e.target.value })
//                 }
//               />
//               <input
//                 className="field"
//                 type="number"
//                 min="1"
//                 max="3650"
//                 placeholder="Validity in days"
//                 required
//                 value={packageForm.validityDays}
//                 onChange={(e) =>
//                   setPackageForm({
//                     ...packageForm,
//                     validityDays: e.target.value,
//                   })
//                 }
//               />
//               <input
//                 className="field"
//                 type="number"
//                 min="1"
//                 placeholder="Usage limit (blank = unlimited)"
//                 value={packageForm.usageLimit}
//                 onChange={(e) =>
//                   setPackageForm({ ...packageForm, usageLimit: e.target.value })
//                 }
//               />
//               <select
//                 className="field"
//                 value={packageForm.status}
//                 onChange={(e) =>
//                   setPackageForm({ ...packageForm, status: e.target.value })
//                 }
//               >
//                 <option value="active">Active</option>
//                 <option value="inactive">Inactive</option>
//               </select>
//               <textarea
//                 className="field sm:col-span-2"
//                 placeholder="Description"
//                 value={packageForm.description || ""}
//                 onChange={(e) =>
//                   setPackageForm({
//                     ...packageForm,
//                     description: e.target.value,
//                   })
//                 }
//               />
//               <fieldset>
//                 <legend className="mb-2 text-sm font-medium">
//                   Available at
//                 </legend>
//                 <div className="flex flex-wrap gap-3">
//                   {activeBranches.map((b) => (
//                     <label
//                       key={b.id}
//                       className="flex items-center gap-2 text-sm"
//                     >
//                       <input
//                         type="checkbox"
//                         checked={packageForm.branchIds.includes(b.id)}
//                         onChange={() =>
//                           toggleBranch(
//                             packageForm.branchIds,
//                             (branchIds) =>
//                               setPackageForm({ ...packageForm, branchIds }),
//                             b.id,
//                           )
//                         }
//                       />
//                       {b.name}
//                     </label>
//                   ))}
//                 </div>
//               </fieldset>
//               <fieldset>
//                 <legend className="mb-2 text-sm font-medium">
//                   Included active services
//                 </legend>
//                 <div className="max-h-36 space-y-2 overflow-auto">
//                   {services
//                     .filter((s) => s.status === "active")
//                     .map((s) => {
//                       const selected = packageForm.services.find(
//                         (x) => Number(x.serviceId) === s.id,
//                       );
//                       return (
//                         <label
//                           key={s.id}
//                           className="flex items-center gap-2 text-sm"
//                         >
//                           <input
//                             type="checkbox"
//                             checked={Boolean(selected)}
//                             onChange={() =>
//                               setPackageForm({
//                                 ...packageForm,
//                                 services: selected
//                                   ? packageForm.services.filter(
//                                       (x) => Number(x.serviceId) !== s.id,
//                                     )
//                                   : [
//                                       ...packageForm.services,
//                                       { serviceId: s.id, quantity: 1 },
//                                     ],
//                               })
//                             }
//                           />
//                           {s.name}
//                           {selected && (
//                             <input
//                               aria-label={`${s.name} quantity`}
//                               className="field ml-auto w-20"
//                               type="number"
//                               min="1"
//                               value={selected.quantity}
//                               onChange={(e) =>
//                                 setPackageForm({
//                                   ...packageForm,
//                                   services: packageForm.services.map((x) =>
//                                     Number(x.serviceId) === s.id
//                                       ? { ...x, quantity: e.target.value }
//                                       : x,
//                                   ),
//                                 })
//                               }
//                             />
//                           )}
//                         </label>
//                       );
//                     })}
//                 </div>
//               </fieldset>
//               <div className="flex justify-end gap-2 sm:col-span-2">
//                 <Button
//                   type="button"
//                   variant="secondary"
//                   onClick={() => beginPackage()}
//                 >
//                   Clear
//                 </Button>
//                 <Button type="submit" loading={saving} icon={Save}>
//                   {packageEditing ? "Save package" : "Create package"}
//                 </Button>
//               </div>
//             </form>
//           )}
//           <div className="card divide-y divide-slate-100">
//             {packages.length ? (
//               packages.map((item) => (
//                 <div
//                   key={item.id}
//                   className="flex flex-wrap items-center justify-between gap-3 p-4"
//                 >
//                   <div>
//                     <h3 className="font-medium text-slate-900">
//                       {item.name}{" "}
//                       <span
//                         className={`ml-2 rounded-full px-2 py-0.5 text-xs ${item.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}
//                       >
//                         {item.status}
//                       </span>
//                     </h3>
//                     <p className="mt-1 text-sm text-slate-500">
//                       {item.validityDays} days ·{" "}
//                       {item.usageLimit ?? "Unlimited"} uses ·{" "}
//                       {item.branches.map((b) => b.name).join(", ")}
//                     </p>
//                     <p className="mt-1 text-sm text-slate-500">
//                       Includes:{" "}
//                       {item.services
//                         .map((s) => `${s.name} × ${s.quantity}`)
//                         .join(", ")}
//                     </p>
//                     <p className="mt-1 text-sm font-medium">
//                       {item.price.toFixed(2)}
//                     </p>
//                   </div>
//                   {editable && (
//                     <Button
//                       variant="secondary"
//                       onClick={() => beginPackage(item)}
//                     >
//                       Edit
//                     </Button>
//                   )}
//                 </div>
//               ))
//             ) : (
//               <p className="p-6 text-sm text-slate-500">
//                 No packages have been configured.
//               </p>
//             )}
//           </div>
//         </>
//       )}
//     </div>
//   );
// }


import { useEffect, useMemo, useState } from 'react';
import { Plus, Save, Tag, X } from 'lucide-react';

import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import SuccessMessage from '../../components/common/SuccessMessage';

import { usePermissions } from '../../hooks/usePermissions';
import { clinicService } from '../../services/clinicService';
import { errorMessage } from '../../services/api';

const blankService = {
  name: '',
  description: '',
  category: '',
  price: '',
  specialities: '',
  branchIds: [],
  status: 'active',
};

const blankPackage = {
  name: '',
  description: '',
  price: '',
  validityDays: 30,
  usageLimit: '',
  branchIds: [],
  services: [],
  status: 'active',
};

// Reusable popup modal
function Modal({ title, onClose, children, saving = false }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="services-modal-title"
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2
              id="services-modal-title"
              className="text-lg font-semibold text-slate-900"
            >
              {title}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Enter the details below and save your changes.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close popup"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-6">
          {children}
        </div>
      </div>
    </div>
  );
}

export default function ServicesPackages() {
  const { can } = usePermissions();
  const editable = can('services.manage');

  const [tab, setTab] = useState('services');

  const [services, setServices] = useState([]);
  const [packages, setPackages] = useState([]);
  const [branches, setBranches] = useState([]);

  const [form, setForm] = useState(blankService);
  const [editing, setEditing] = useState(null);

  const [packageForm, setPackageForm] = useState(blankPackage);
  const [packageEditing, setPackageEditing] = useState(null);

  const [serviceModalOpen, setServiceModalOpen] = useState(false);
  const [packageModalOpen, setPackageModalOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const activeBranches = useMemo(
    () => branches.filter((b) => b.status === 'active'),
    [branches]
  );

  const modalOpen = serviceModalOpen || packageModalOpen;

  // Prevent background scrolling and support Escape key.
  useEffect(() => {
    if (!modalOpen) return;

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !saving) {
        closeModals();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [modalOpen, saving]);

  const refresh = async () => {
    setLoading(true);
    setError('');

    try {
      const [s, p, b] = await Promise.all([
        clinicService.services({ limit: 100 }),
        clinicService.packages({ limit: 100 }),
        clinicService.branches(),
      ]);

      setServices(s.data.items || []);
      setPackages(p.data.items || []);
      setBranches(b.data.branches || []);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const closeModals = () => {
    if (saving) return;

    setServiceModalOpen(false);
    setPackageModalOpen(false);
  };

  // -----------------------------
  // SERVICE FORM
  // -----------------------------

  const beginService = (item = null) => {
    setError('');
    setNotice('');

    setEditing(item?.id || null);

    setForm(
      item
        ? {
            ...item,
            price: String(item.price ?? ''),
            specialities: (item.specialities || []).join(', '),
            branchIds: (item.branches || []).map((b) => b.id),
          }
        : {
            ...blankService,
            branchIds: activeBranches.map((b) => b.id),
          }
    );

    setPackageModalOpen(false);
    setServiceModalOpen(true);
  };

  const saveService = async (e) => {
    e.preventDefault();

    setSaving(true);
    setError('');
    setNotice('');

    try {
      const body = {
        ...form,
        price: Number(form.price),
        specialities: form.specialities
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean),
        branchIds: form.branchIds.map(Number),
      };

      if (editing) {
        await clinicService.updateService(editing, body);
      } else {
        await clinicService.createService(body);
      }

      setNotice(editing ? 'Service updated successfully.' : 'Service created successfully.');

      setForm(blankService);
      setEditing(null);
      setServiceModalOpen(false);

      await refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  // -----------------------------
  // PACKAGE FORM
  // -----------------------------

  const beginPackage = (item = null) => {
    setError('');
    setNotice('');

    setPackageEditing(item?.id || null);

    setPackageForm(
      item
        ? {
            ...item,
            price: String(item.price ?? ''),
            usageLimit: item.usageLimit ?? '',
            branchIds: (item.branches || []).map((b) => b.id),
            services: (item.services || []).map(({ id, quantity }) => ({
              serviceId: id,
              quantity,
            })),
          }
        : {
            ...blankPackage,
            branchIds: activeBranches.map((b) => b.id),
          }
    );

    setServiceModalOpen(false);
    setPackageModalOpen(true);
  };

  const savePackage = async (e) => {
    e.preventDefault();

    setSaving(true);
    setError('');
    setNotice('');

    try {
      const body = {
        ...packageForm,
        price: Number(packageForm.price),
        validityDays: Number(packageForm.validityDays),
        usageLimit:
          packageForm.usageLimit === ''
            ? null
            : Number(packageForm.usageLimit),
        branchIds: packageForm.branchIds.map(Number),
        services: packageForm.services.map((x) => ({
          serviceId: Number(x.serviceId),
          quantity: Number(x.quantity),
        })),
      };

      if (packageEditing) {
        await clinicService.updatePackage(packageEditing, body);
      } else {
        await clinicService.createPackage(body);
      }

      setNotice(
        packageEditing
          ? 'Package updated successfully.'
          : 'Package created successfully.'
      );

      setPackageForm(blankPackage);
      setPackageEditing(null);
      setPackageModalOpen(false);

      await refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  // -----------------------------
  // COMMON HELPERS
  // -----------------------------

  const toggleBranch = (current, set, id) => {
    set(
      current.includes(id)
        ? current.filter((x) => x !== id)
        : [...current, id]
    );
  };

  const togglePackageService = (serviceId) => {
    const selected = packageForm.services.find(
      (x) => Number(x.serviceId) === serviceId
    );

    setPackageForm({
      ...packageForm,
      services: selected
        ? packageForm.services.filter(
            (x) => Number(x.serviceId) !== serviceId
          )
        : [
            ...packageForm.services,
            { serviceId, quantity: 1 },
          ],
    });
  };

  if (loading) {
    return <LoadingSpinner />;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">

      {/* PAGE HEADER */}

      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Tag className="h-6 w-6 text-primary-700" />

            <h1 className="text-2xl font-semibold text-slate-900">
              Services & Packages
            </h1>
          </div>

          <p className="mt-1 text-sm text-slate-500">
            Manage catalog entries and branch availability. These entries do not
            create consultations, invoices, or payments.
          </p>
        </div>
      </header>

      <ErrorMessage>{error}</ErrorMessage>
      <SuccessMessage>{notice}</SuccessMessage>

      {/* TABS */}

      <div className="flex gap-2 border-b border-slate-200">
        <button
          type="button"
          className={`px-4 py-2 text-sm ${
            tab === 'services'
              ? 'border-b-2 border-primary-700 font-semibold text-primary-700'
              : 'text-slate-600'
          }`}
          onClick={() => setTab('services')}
        >
          Services ({services.length})
        </button>

        <button
          type="button"
          className={`px-4 py-2 text-sm ${
            tab === 'packages'
              ? 'border-b-2 border-primary-700 font-semibold text-primary-700'
              : 'text-slate-600'
          }`}
          onClick={() => setTab('packages')}
        >
          Packages ({packages.length})
        </button>
      </div>

      {/* ==================================
          SERVICES TAB
      ================================== */}

      {tab === 'services' ? (
        <>
          <div className="flex justify-end">
            {editable && (
              <Button
                icon={Plus}
                onClick={() => beginService()}
              >
                Add service
              </Button>
            )}
          </div>

          {/* SERVICE LIST */}

          <div className="card divide-y divide-slate-100">
            {services.length ? (
              services.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4"
                >
                  <div>
                    <h3 className="font-medium text-slate-900">
                      {item.name}

                      <span
                        className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
                          item.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {item.status}
                      </span>
                    </h3>

                    <p className="mt-1 text-sm text-slate-500">
                      {item.category || 'Uncategorized'}
                      {' · '}
                      {(item.branches || []).map((b) => b.name).join(', ')}
                      {' · '}
                      {(item.specialities || []).join(', ') || 'No speciality'}
                    </p>

                    <p className="mt-1 text-sm font-medium">
                      {Number(item.price).toFixed(2)}
                    </p>
                  </div>

                  {editable && (
                    <div className="flex gap-2">
                      <Button
                        variant="secondary"
                        onClick={() => beginService(item)}
                      >
                        Edit
                      </Button>

                      <Button
                        variant="secondary"
                        onClick={async () => {
                          try {
                            await clinicService.setServiceStatus(
                              item.id,
                              item.status === 'active' ? 'inactive' : 'active'
                            );

                            await refresh();
                          } catch (e) {
                            setError(errorMessage(e));
                          }
                        }}
                      >
                        {item.status === 'active' ? 'Deactivate' : 'Activate'}
                      </Button>
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="p-10 text-center">
                <Tag className="mx-auto mb-3 h-10 w-10 text-slate-300" />

                <h3 className="font-medium text-slate-800">
                  No services found
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  Add your first clinic service to get started.
                </p>
              </div>
            )}
          </div>
        </>
      ) : (

        /* ==================================
           PACKAGES TAB
        ================================== */

        <>
          <div className="flex justify-end">
            {editable && (
              <Button
                icon={Plus}
                onClick={() => beginPackage()}
              >
                Add package
              </Button>
            )}
          </div>

          {/* PACKAGE LIST */}

          <div className="card divide-y divide-slate-100">
            {packages.length ? (
              packages.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4"
                >
                  <div>
                    <h3 className="font-medium text-slate-900">
                      {item.name}

                      <span
                        className={`ml-2 rounded-full px-2 py-0.5 text-xs ${
                          item.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {item.status}
                      </span>
                    </h3>

                    <p className="mt-1 text-sm text-slate-500">
                      {item.validityDays} days
                      {' · '}
                      {item.usageLimit ?? 'Unlimited'} uses
                      {' · '}
                      {(item.branches || []).map((b) => b.name).join(', ')}
                    </p>

                    <p className="mt-1 text-sm text-slate-500">
                      Includes:{' '}
                      {(item.services || [])
                        .map((s) => `${s.name} × ${s.quantity}`)
                        .join(', ') || 'No services'}
                    </p>

                    <p className="mt-1 text-sm font-medium">
                      {Number(item.price).toFixed(2)}
                    </p>
                  </div>

                  {editable && (
                    <Button
                      variant="secondary"
                      onClick={() => beginPackage(item)}
                    >
                      Edit
                    </Button>
                  )}
                </div>
              ))
            ) : (
              <div className="p-10 text-center">
                <Tag className="mx-auto mb-3 h-10 w-10 text-slate-300" />

                <h3 className="font-medium text-slate-800">
                  No packages found
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  Create your first service package.
                </p>
              </div>
            )}
          </div>
        </>
      )}

      {/* ==================================
          ADD / EDIT SERVICE MODAL
      ================================== */}

      {serviceModalOpen && (
        <Modal
          title={editing ? 'Edit Service' : 'Add New Service'}
          onClose={closeModals}
          saving={saving}
        >
          <form onSubmit={saveService} className="grid gap-5 sm:grid-cols-2">

            <ErrorMessage>{error}</ErrorMessage>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Service name *
              </label>

              <input
                className="field w-full"
                placeholder="e.g. General Consultation"
                required
                maxLength={150}
                value={form.name}
                onChange={(e) =>
                  setForm({ ...form, name: e.target.value })
                }
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Category
              </label>

              <input
                className="field w-full"
                placeholder="e.g. Consultation"
                value={form.category || ''}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value })
                }
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Price *
              </label>

              <input
                className="field w-full"
                type="number"
                min="0"
                step="0.01"
                placeholder="Enter service price"
                required
                value={form.price}
                onChange={(e) =>
                  setForm({ ...form, price: e.target.value })
                }
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Specialities
              </label>

              <input
                className="field w-full"
                placeholder="General, Dental, Eye"
                value={form.specialities}
                onChange={(e) =>
                  setForm({ ...form, specialities: e.target.value })
                }
              />

              <p className="mt-1 text-xs text-slate-400">
                Separate multiple specialities with commas.
              </p>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Description
              </label>

              <textarea
                className="field w-full"
                rows={3}
                placeholder="Describe this service..."
                value={form.description || ''}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
              />
            </div>

            <fieldset className="sm:col-span-2">
              <legend className="mb-2 text-sm font-medium text-slate-700">
                Available at branches
              </legend>

              <div className="grid gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-2">
                {activeBranches.length ? (
                  activeBranches.map((b) => (
                    <label
                      key={b.id}
                      className="flex items-center gap-2 text-sm text-slate-700"
                    >
                      <input
                        type="checkbox"
                        checked={form.branchIds.includes(b.id)}
                        onChange={() =>
                          toggleBranch(
                            form.branchIds,
                            (branchIds) =>
                              setForm({ ...form, branchIds }),
                            b.id
                          )
                        }
                      />

                      {b.name}
                    </label>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">
                    No active branches available.
                  </p>
                )}
              </div>
            </fieldset>

            <div className="sm:col-span-2 flex justify-end gap-3 border-t border-slate-100 pt-4">
              <Button
                type="button"
                variant="secondary"
                onClick={closeModals}
                disabled={saving}
              >
                Cancel
              </Button>

              <Button
                type="submit"
                loading={saving}
                icon={Save}
              >
                {editing ? 'Save Changes' : 'Create Service'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ==================================
          ADD / EDIT PACKAGE MODAL
      ================================== */}

      {packageModalOpen && (
        <Modal
          title={packageEditing ? 'Edit Package' : 'Add New Package'}
          onClose={closeModals}
          saving={saving}
        >
          <form onSubmit={savePackage} className="grid gap-5 sm:grid-cols-2">

            <ErrorMessage>{error}</ErrorMessage>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Package name *
              </label>

              <input
                className="field w-full"
                placeholder="e.g. Full Body Checkup"
                required
                maxLength={150}
                value={packageForm.name}
                onChange={(e) =>
                  setPackageForm({ ...packageForm, name: e.target.value })
                }
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Package price *
              </label>

              <input
                className="field w-full"
                type="number"
                min="0"
                step="0.01"
                placeholder="Enter package price"
                required
                value={packageForm.price}
                onChange={(e) =>
                  setPackageForm({ ...packageForm, price: e.target.value })
                }
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Validity (days) *
              </label>

              <input
                className="field w-full"
                type="number"
                min="1"
                max="3650"
                required
                value={packageForm.validityDays}
                onChange={(e) =>
                  setPackageForm({
                    ...packageForm,
                    validityDays: e.target.value,
                  })
                }
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Usage limit
              </label>

              <input
                className="field w-full"
                type="number"
                min="1"
                placeholder="Blank = unlimited"
                value={packageForm.usageLimit}
                onChange={(e) =>
                  setPackageForm({
                    ...packageForm,
                    usageLimit: e.target.value,
                  })
                }
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Status
              </label>

              <select
                className="field w-full"
                value={packageForm.status}
                onChange={(e) =>
                  setPackageForm({
                    ...packageForm,
                    status: e.target.value,
                  })
                }
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Description
              </label>

              <textarea
                className="field w-full"
                rows={3}
                placeholder="Describe this package..."
                value={packageForm.description || ''}
                onChange={(e) =>
                  setPackageForm({
                    ...packageForm,
                    description: e.target.value,
                  })
                }
              />
            </div>

            {/* BRANCH SELECTION */}

            <fieldset>
              <legend className="mb-2 text-sm font-medium text-slate-700">
                Available at branches
              </legend>

              <div className="max-h-40 space-y-3 overflow-y-auto rounded-xl border border-slate-200 p-4">
                {activeBranches.length ? (
                  activeBranches.map((b) => (
                    <label
                      key={b.id}
                      className="flex items-center gap-2 text-sm text-slate-700"
                    >
                      <input
                        type="checkbox"
                        checked={packageForm.branchIds.includes(b.id)}
                        onChange={() =>
                          toggleBranch(
                            packageForm.branchIds,
                            (branchIds) =>
                              setPackageForm({
                                ...packageForm,
                                branchIds,
                              }),
                            b.id
                          )
                        }
                      />

                      {b.name}
                    </label>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">
                    No active branches available.
                  </p>
                )}
              </div>
            </fieldset>

            {/* INCLUDED SERVICES */}

            <fieldset>
              <legend className="mb-2 text-sm font-medium text-slate-700">
                Included active services
              </legend>

              <div className="max-h-40 space-y-3 overflow-y-auto rounded-xl border border-slate-200 p-4">
                {services.filter((s) => s.status === 'active').length ? (
                  services
                    .filter((s) => s.status === 'active')
                    .map((s) => {
                      const selected = packageForm.services.find(
                        (x) => Number(x.serviceId) === s.id
                      );

                      return (
                        <div
                          key={s.id}
                          className="flex items-center gap-2"
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(selected)}
                            onChange={() => togglePackageService(s.id)}
                          />

                          <span className="flex-1 text-sm text-slate-700">
                            {s.name}
                          </span>

                          {selected && (
                            <input
                              aria-label={`${s.name} quantity`}
                              className="field w-20"
                              type="number"
                              min="1"
                              value={selected.quantity}
                              onChange={(e) =>
                                setPackageForm({
                                  ...packageForm,
                                  services: packageForm.services.map((x) =>
                                    Number(x.serviceId) === s.id
                                      ? {
                                          ...x,
                                          quantity: e.target.value,
                                        }
                                      : x
                                  ),
                                })
                              }
                            />
                          )}
                        </div>
                      );
                    })
                ) : (
                  <p className="text-sm text-slate-500">
                    Create active services before adding them to a package.
                  </p>
                )}
              </div>
            </fieldset>

            <div className="sm:col-span-2 flex justify-end gap-3 border-t border-slate-100 pt-4">
              <Button
                type="button"
                variant="secondary"
                onClick={closeModals}
                disabled={saving}
              >
                Cancel
              </Button>

              <Button
                type="submit"
                loading={saving}
                icon={Save}
              >
                {packageEditing ? 'Save Changes' : 'Create Package'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
