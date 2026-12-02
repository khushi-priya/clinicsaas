// import { useEffect, useState } from 'react';
// import { Building2, ExternalLink, Save } from 'lucide-react';
// import Button from '../../components/common/Button';
// import ErrorMessage from '../../components/common/ErrorMessage';
// import LoadingSpinner from '../../components/common/LoadingSpinner';
// import SuccessMessage from '../../components/common/SuccessMessage';
// import { mobileDigits, sanitizeMobileInput } from '../../utils/validators';
// import { clinicService } from '../../services/clinicService';
// import BusinessAddressLookup from '../../components/clinic/BusinessAddressLookup';
// import { errorMessage, fieldErrors } from '../../services/api';
// import { usePermissions } from '../../hooks/usePermissions';

// const initial = { name: '', description: '', websiteHeadline: '', email: '', mobile: '', website: '', registrationNumber: '', address: '', postalCode: '', city: '', state: '', country: '', speciality: '', additionalSpecialities: '', clinicType: '' };
// const fieldClass = 'field mt-1';

// export default function ClinicProfile() {
//   const { can } = usePermissions();
//   const editable = can('clinic.settings.update');
//   const [form, setForm] = useState(initial);
//   const [loading, setLoading] = useState(true);
//   const [saving, setSaving] = useState(false);
//   const [error, setError] = useState('');
//   const [errors, setErrors] = useState({});
//   const [notice, setNotice] = useState('');
//   const [specialities, setSpecialities] = useState([]);
//   const [specialityIds, setSpecialityIds] = useState([]);
//   useEffect(() => {
//     Promise.all([clinicService.profile(), clinicService.publicSpecialities().catch(() => ({ data: [] }))]).then(([res, catalog]) => {
//       const profile = res.data.profile;
//       setForm({ ...initial, ...profile, additionalSpecialities: (profile.additionalSpecialities || []).join(', ') });
//       setSpecialityIds(profile.specialityIds || []);
//       const options = [...(catalog.data || []), ...(profile.categories || []).filter((linked) => !(catalog.data || []).some((item) => item.id === linked.id))];
//       setSpecialities(options);
//     }).catch((e) => setError(errorMessage(e))).finally(() => setLoading(false));
//   }, []);
//   const set = (key) => (event) => setForm((old) => ({ ...old, [key]: key === 'mobile' ? sanitizeMobileInput(event.target.value) : event.target.value }));
//   const submit = async (event) => {
//     event.preventDefault(); setSaving(true); setError(''); setNotice(''); setErrors({});
//     const body = {
//       name: form.name, description: form.description, websiteHeadline: form.websiteHeadline, email: form.email, mobile: form.mobile, website: form.website,
//       registrationNumber: form.registrationNumber, address: form.address, postalCode: form.postalCode,
//       city: form.city, state: form.state, country: form.country, speciality: form.speciality, clinicType: form.clinicType,
//       specialityIds,
//     };
//     try {
//       const res = await clinicService.updateProfile(body);
//       setForm({ ...initial, ...res.data.profile, additionalSpecialities: (res.data.profile.additionalSpecialities || []).join(', ') });
//       setSpecialityIds(res.data.profile.specialityIds || []);
//       setNotice('Clinic profile saved.');
//     } catch (e) { setErrors(fieldErrors(e)); setError(errorMessage(e)); }
//     finally { setSaving(false); }
//   };
//   if (loading) return <LoadingSpinner />;
//   const field = (label, name, props = {}) => <label className="text-sm font-medium text-slate-700">{label}<input className={fieldClass} value={name === 'mobile' ? mobileDigits(form[name]) : form[name] || ''} onChange={set(name)} disabled={!editable} {...(name === 'mobile' ? { type: 'tel', inputMode: 'numeric', maxLength: 10, pattern: '[0-9]{10}' } : {})} {...props} />{errors[name] && <span className="mt-1 block text-xs text-red-600">{errors[name]}</span>}</label>;
//   return <div className="mx-auto max-w-4xl space-y-6">
//     <header><div className="flex items-center gap-2"><Building2 className="h-6 w-6 text-primary-700" /><h1 className="text-2xl font-semibold text-slate-900">Clinic profile</h1></div><p className="mt-1 text-sm text-slate-500">Manage the clinic identity and contact details for this workspace.</p></header>
//     <ErrorMessage>{error}</ErrorMessage><SuccessMessage>{notice}</SuccessMessage>
//     <form onSubmit={submit} className="space-y-5">
//       <section className="card grid gap-4 p-5 sm:grid-cols-2"><h2 className="font-semibold text-slate-900 sm:col-span-2">Clinic information</h2>
//         {field('Homepage headline', 'websiteHeadline', { maxLength: 180 })}
//         {field('Clinic name', 'name', { required: true })}
//         {specialities.length > 0 ? <fieldset className="sm:col-span-2"><legend className="text-sm font-medium text-slate-700">Specialities</legend><div className="mt-2 grid gap-2 sm:grid-cols-2">{specialities.map((item) => <label key={item.id} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700"><input type="checkbox" disabled={!editable} checked={specialityIds.includes(item.id)} onChange={(event) => setSpecialityIds((ids) => event.target.checked ? [...ids, item.id] : ids.filter((id) => id !== item.id))} />{item.name}{item.status === 'inactive' && <span className="text-xs text-amber-700">(inactive)</span>}</label>)}</div></fieldset> : <>{field('Primary speciality', 'speciality')}{field('Additional specialities (comma separated)', 'additionalSpecialities')}</>}
//         {field('Clinic type', 'clinicType')}
//         {field('Clinic email', 'email', { type: 'email' })}{field('Clinic phone', 'mobile', { type: 'tel' })}
//         {field('Website', 'website', { type: 'url' })}{field('Registration number', 'registrationNumber')}
//         <label className="text-sm font-medium text-slate-700 sm:col-span-2">Description<textarea className={`${fieldClass} min-h-24`} value={form.description || ''} onChange={set('description')} maxLength={2000} disabled={!editable} /></label>
//       </section>
//       <section className="card grid gap-4 p-5 sm:grid-cols-2"><h2 className="font-semibold text-slate-900 sm:col-span-2">Clinic address</h2>
//         <BusinessAddressLookup onSelect={(result) => setForm((current) => ({ ...current, address: result.address.line1 || result.displayName, city: result.address.city, state: result.address.state, postalCode: result.address.postalCode, country: result.address.country }))} />
//         <label className="text-sm font-medium text-slate-700 sm:col-span-2">Address<textarea className={`${fieldClass} min-h-20`} value={form.address || ''} onChange={set('address')} disabled={!editable} /></label>
//         {field('Postal code', 'postalCode')}{field('City', 'city')}{field('State', 'state')}{field('Country', 'country')}
//       </section>
//       <section className="card flex flex-wrap items-center justify-between gap-4 p-5"><div className="min-w-0"><h2 className="font-semibold text-slate-900">Public clinic website</h2><p className="mt-1 text-sm text-slate-500">Manage branding images and publication from Website Management.</p></div><a className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700" href="/clinic/website"><ExternalLink className="h-4 w-4" />Website Management</a></section>
//       {editable && <div className="flex justify-end"><Button type="submit" loading={saving} icon={Save}>Save profile</Button></div>}
//     </form>
//   </div>;
// }



import { useEffect, useState } from 'react';
import { Building2, ExternalLink, Save } from 'lucide-react';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import SuccessMessage from '../../components/common/SuccessMessage';
import { mobileDigits, sanitizeMobileInput } from '../../utils/validators';
import { clinicService } from '../../services/clinicService';
import BusinessAddressLookup from '../../components/clinic/BusinessAddressLookup';
import { errorMessage, fieldErrors } from '../../services/api';
import { usePermissions } from '../../hooks/usePermissions';

const initial = {
  name: '',
  description: '',
  websiteHeadline: '',
  email: '',
  mobile: '',
  website: '',
  registrationNumber: '',
  address: '',
  postalCode: '',
  city: '',
  state: '',
  country: '',
  speciality: '',
  additionalSpecialities: '',
  clinicType: '',
};

const fieldClass = 'field mt-1';

export default function ClinicProfile() {
  const { can } = usePermissions();
  const editable = can('clinic.settings.update');

  const [form, setForm] = useState(initial);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState('');
  const [specialities, setSpecialities] = useState([]);
  const [specialityIds, setSpecialityIds] = useState([]);

  useEffect(() => {
    Promise.all([
      clinicService.profile(),
      clinicService.publicSpecialities().catch(() => ({ data: [] })),
    ])
      .then(([res, catalog]) => {
        const profile = res.data.profile;

        setForm({
          ...initial,
          ...profile,
          additionalSpecialities: (
            profile.additionalSpecialities || []
          ).join(', '),
        });

        setSpecialityIds(profile.specialityIds || []);

        const options = [
          ...(catalog.data || []),
          ...(profile.categories || []).filter(
            (linked) =>
              !(catalog.data || []).some(
                (item) => item.id === linked.id,
              ),
          ),
        ];

        setSpecialities(options);
      })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  const set = (key) => (event) =>
    setForm((old) => ({
      ...old,
      [key]:
        key === 'mobile'
          ? sanitizeMobileInput(event.target.value)
          : event.target.value,
    }));

  const submit = async (event) => {
    event.preventDefault();

    setSaving(true);
    setError('');
    setNotice('');
    setErrors({});

    const body = {
      name: form.name,
      description: form.description,
      websiteHeadline: form.websiteHeadline,
      email: form.email,
      mobile: form.mobile,
      website: form.website,
      registrationNumber: form.registrationNumber,
      address: form.address,
      postalCode: form.postalCode,
      city: form.city,
      state: form.state,
      country: form.country,
      speciality: form.speciality,
      clinicType: form.clinicType,
      specialityIds,
    };

    try {
      const res = await clinicService.updateProfile(body);

      setForm({
        ...initial,
        ...res.data.profile,
        additionalSpecialities: (
          res.data.profile.additionalSpecialities || []
        ).join(', '),
      });

      setSpecialityIds(res.data.profile.specialityIds || []);
      setNotice('Clinic profile saved.');
    } catch (e) {
      setErrors(fieldErrors(e));
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  const field = (label, name, props = {}) => (
    <label className="text-sm font-medium text-slate-700">
      {label}
      <input
        className={fieldClass}
        value={
          name === 'mobile'
            ? mobileDigits(form[name])
            : form[name] || ''
        }
        onChange={set(name)}
        disabled={!editable}
        {...(name === 'mobile'
          ? {
              type: 'tel',
              inputMode: 'numeric',
              maxLength: 10,
              pattern: '[0-9]{10}',
            }
          : {})}
        {...props}
      />
      {errors[name] && (
        <span className="mt-1 block text-xs text-red-600">
          {errors[name]}
        </span>
      )}
    </label>
  );

  return (
    <div className="w-full max-w-none space-y-6">
      <header>
        <div className="flex items-center gap-2">
          <Building2 className="h-6 w-6 text-primary-700" />
          <h1 className="text-2xl font-semibold text-slate-900">
            Clinic profile
          </h1>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          Manage the clinic identity and contact details for this workspace.
        </p>
      </header>

      <ErrorMessage>{error}</ErrorMessage>
      <SuccessMessage>{notice}</SuccessMessage>

      <form onSubmit={submit} className="w-full space-y-5">
        <section className="card grid w-full gap-4 p-5 sm:grid-cols-2 sm:p-6">
          <h2 className="font-semibold text-slate-900 sm:col-span-2">
            Clinic information
          </h2>

          {field('Homepage headline', 'websiteHeadline', {
            maxLength: 180,
          })}

          {field('Clinic name', 'name', { required: true })}

          {specialities.length > 0 ? (
            <fieldset className="sm:col-span-2">
              <legend className="text-sm font-medium text-slate-700">
                Specialities
              </legend>

              <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {specialities.map((item) => (
                  <label
                    key={item.id}
                    className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700"
                  >
                    <input
                      type="checkbox"
                      disabled={!editable}
                      checked={specialityIds.includes(item.id)}
                      onChange={(event) =>
                        setSpecialityIds((ids) =>
                          event.target.checked
                            ? [...ids, item.id]
                            : ids.filter((id) => id !== item.id),
                        )
                      }
                    />
                    {item.name}
                    {item.status === 'inactive' && (
                      <span className="text-xs text-amber-700">
                        (inactive)
                      </span>
                    )}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : (
            <>
              {field('Primary speciality', 'speciality')}
              {field(
                'Additional specialities (comma separated)',
                'additionalSpecialities',
              )}
            </>
          )}

          {field('Clinic type', 'clinicType')}
          {field('Clinic email', 'email', { type: 'email' })}
          {field('Clinic phone', 'mobile', { type: 'tel' })}
          {field('Website', 'website', { type: 'url' })}
          {field('Registration number', 'registrationNumber')}

          <label className="text-sm font-medium text-slate-700 sm:col-span-2">
            Description
            <textarea
              className={`${fieldClass} min-h-24`}
              value={form.description || ''}
              onChange={set('description')}
              maxLength={2000}
              disabled={!editable}
            />
          </label>
        </section>

        <section className="card grid w-full gap-4 p-5 sm:grid-cols-2 sm:p-6">
          <h2 className="font-semibold text-slate-900 sm:col-span-2">
            Clinic address
          </h2>

          <div className="sm:col-span-2">
            <BusinessAddressLookup
              onSelect={(result) =>
                setForm((current) => ({
                  ...current,
                  address:
                    result.address.line1 || result.displayName,
                  city: result.address.city,
                  state: result.address.state,
                  postalCode: result.address.postalCode,
                  country: result.address.country,
                }))
              }
            />
          </div>

          <label className="text-sm font-medium text-slate-700 sm:col-span-2">
            Address
            <textarea
              className={`${fieldClass} min-h-20`}
              value={form.address || ''}
              onChange={set('address')}
              disabled={!editable}
            />
          </label>

          {field('Postal code', 'postalCode')}
          {field('City', 'city')}
          {field('State', 'state')}
          {field('Country', 'country')}
        </section>

        <section className="card flex w-full flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="min-w-0">
            <h2 className="font-semibold text-slate-900">
              Public clinic website
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Manage branding images and publication from Website Management.
            </p>
          </div>

          <a
            className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            href="/clinic/website"
          >
            <ExternalLink className="h-4 w-4" />
            Website Management
          </a>
        </section>

        {editable && (
          <div className="flex justify-end">
            <Button type="submit" loading={saving} icon={Save}>
              Save profile
            </Button>
          </div>
        )}
      </form>
    </div>
  );
}
