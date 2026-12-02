



import { useEffect, useState } from 'react';
import {
  Globe2,
  Save,
  Settings2,
  X,
  Clock3,
  CalendarDays,
  Languages,
  Coins,
} from 'lucide-react';

import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import SuccessMessage from '../../components/common/SuccessMessage';
import { clinicService } from '../../services/clinicService';
import { errorMessage, fieldErrors } from '../../services/api';
import { usePermissions } from '../../hooks/usePermissions';

const empty = {
  timeZone: '',
  currency: '',
  dateFormat: 'DD/MM/YYYY',
  language: '',
  triageEnabled: true,
  checkInEarlyMinutes: 30,
};

export default function ClinicSettings() {
  const { can } = usePermissions();
  const editable = can('clinic.settings.update');

  const [form, setForm] = useState(empty);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState('');

  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    clinicService
      .settings()
      .then((res) => {
        setForm({
          ...empty,
          ...res.data.settings.general,
        });
      })
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  const set = (key) => (event) => {
    setForm((old) => ({
      ...old,
      [key]: event.target.value,
    }));
  };

  const openSaveModal = () => {
    setError('');
    setErrors({});
    setModalOpen(true);
  };

  const closeModal = () => {
    if (saving) return;
    setModalOpen(false);
    setErrors({});
  };

  const submit = async (event) => {
    event.preventDefault();

    setSaving(true);
    setError('');
    setNotice('');
    setErrors({});

    try {
      const res = await clinicService.updateSettings(form);

      setForm({
        ...empty,
        ...res.data.settings.general,
      });

      setNotice('General settings saved successfully.');
      setModalOpen(false);
    } catch (e) {
      setErrors(fieldErrors(e));
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingSpinner />;
  }

  return (
    <div className="w-full max-w-none space-y-6">

      {/* Page header */}
      <header>
        <div className="flex items-center gap-2">
          <Settings2 className="h-6 w-6 text-primary-700" />

          <h1 className="text-2xl font-semibold text-slate-900">
            Clinic settings
          </h1>
        </div>

        <p className="mt-1 text-sm text-slate-500">
          General display preferences used by clinic administration.
        </p>
      </header>

      <ErrorMessage>{error}</ErrorMessage>
      <SuccessMessage>{notice}</SuccessMessage>

      {/* Settings overview */}
      <section className="card w-full space-y-5 p-5 sm:p-6">

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Globe2 className="h-5 w-5 text-primary-700" />

              <h2 className="font-semibold text-slate-900">
                Locale and formats
              </h2>
            </div>

                <p className="mt-1 text-sm text-slate-500">
                  Configure clinic locale preferences and the patient triage workflow.
            </p>
          </div>

          {editable && (
            <Button
              type="button"
              icon={Save}
              onClick={openSaveModal}
            >
              Save settings
            </Button>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">

          {/* Time zone */}
          <div className="rounded-xl border border-slate-200 p-4">
            <div className="flex items-center gap-2">
              <Clock3 className="h-5 w-5 text-primary-700" />

              <h3 className="text-sm font-semibold text-slate-800">
                Time zone
              </h3>
            </div>

            <p className="mt-3 break-all text-sm text-slate-700">
              {form.timeZone || 'Not configured'}
            </p>

            <p className="mt-1 text-xs text-slate-500">
              IANA time zone identifier
            </p>
          </div>

          {/* Currency */}
          <div className="rounded-xl border border-slate-200 p-4">
            <div className="flex items-center gap-2">
              <Coins className="h-5 w-5 text-primary-700" />

              <h3 className="text-sm font-semibold text-slate-800">
                Currency
              </h3>
            </div>

            <p className="mt-3 text-sm text-slate-700">
              {form.currency || 'Not configured'}
            </p>

            <p className="mt-1 text-xs text-slate-500">
              Three-letter currency code
            </p>
          </div>

          {/* Date format */}
          <div className="rounded-xl border border-slate-200 p-4">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5 text-primary-700" />

              <h3 className="text-sm font-semibold text-slate-800">
                Date format
              </h3>
            </div>

            <p className="mt-3 text-sm text-slate-700">
              {form.dateFormat || 'DD/MM/YYYY'}
            </p>

            <p className="mt-1 text-xs text-slate-500">
              Preferred date display format
            </p>
          </div>

          {/* Language */}
          <div className="rounded-xl border border-slate-200 p-4">
            <div className="flex items-center gap-2">
              <Languages className="h-5 w-5 text-primary-700" />

              <h3 className="text-sm font-semibold text-slate-800">
                Language
              </h3>
            </div>

            <p className="mt-3 text-sm text-slate-700">
              {form.language || 'Not configured'}
            </p>

            <p className="mt-1 text-xs text-slate-500">
              BCP-47 language tag
            </p>
          </div>
        </div>
      </section>

      {/* Information */}
      <section className="rounded-xl border border-blue-100 bg-blue-50 p-4">
        <p className="text-sm leading-6 text-blue-900">
          Appointment, patient ID, prescription and invoice preferences
          are not shown because those operational modules are not
          implemented yet.
        </p>
      </section>

      {/* Save settings popup */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-sm sm:p-6"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !saving
            ) {
              closeModal();
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-modal-title"
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >

            {/* Modal header */}
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 sm:px-6">
              <div>
                <h2
                  id="settings-modal-title"
                  className="text-lg font-semibold text-slate-900"
                >
                  Update clinic settings
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Configure your clinic's regional preferences.
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                aria-label="Close popup"
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal form */}
            <form
              onSubmit={submit}
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">

                {error && (
                  <div>
                    <ErrorMessage>{error}</ErrorMessage>
                  </div>
                )}

                {/* Time zone */}
                <label className="block text-sm font-medium text-slate-700">
                  Time zone

                  <input
                    className="field mt-1"
                    value={form.timeZone || ''}
                    onChange={set('timeZone')}
                    placeholder="e.g. Asia/Kolkata"
                    disabled={!editable || saving}
                  />

                  <span className="mt-1 block text-xs font-normal text-slate-500">
                    Use an IANA time zone identifier, such as
                    Asia/Kolkata.
                  </span>

                  {errors.timeZone && (
                    <span className="mt-1 block text-xs text-red-600">
                      {errors.timeZone}
                    </span>
                  )}
                </label>

                {/* Currency */}
                <label className="block text-sm font-medium text-slate-700">
                  Currency code

                  <input
                    className="field mt-1 max-w-full uppercase sm:max-w-xs"
                    value={form.currency || ''}
                    onChange={(event) =>
                      setForm((old) => ({
                        ...old,
                        currency: event.target.value.toUpperCase(),
                      }))
                    }
                    maxLength={3}
                    placeholder="INR"
                    disabled={!editable || saving}
                  />

                  <span className="mt-1 block text-xs font-normal text-slate-500">
                    Enter a three-letter ISO currency code.
                  </span>

                  {errors.currency && (
                    <span className="mt-1 block text-xs text-red-600">
                      {errors.currency}
                    </span>
                  )}
                </label>

                {/* Date format */}
                <label className="block text-sm font-medium text-slate-700">
                  Date format

                  <select
                    className="field mt-1"
                    value={form.dateFormat || 'DD/MM/YYYY'}
                    onChange={set('dateFormat')}
                    disabled={!editable || saving}
                  >
                    <option value="DD/MM/YYYY">
                      DD/MM/YYYY (30/11/2026)
                    </option>

                    <option value="MM/DD/YYYY">
                      MM/DD/YYYY (11/30/2026)
                    </option>

                    <option value="YYYY-MM-DD">
                      YYYY-MM-DD (2026-11-30)
                    </option>
                  </select>
                </label>

                {/* Language */}
                <label className="block text-sm font-medium text-slate-700">
                  Language tag

                  <input
                    className="field mt-1"
                    value={form.language || ''}
                    onChange={set('language')}
                    placeholder="en-IN"
                    disabled={!editable || saving}
                  />

                  <span className="mt-1 block text-xs font-normal text-slate-500">
                    Optional BCP-47 language tag, for example en-IN.
                  </span>

                  {errors.language && (
                    <span className="mt-1 block text-xs text-red-600">
                      {errors.language}
                    </span>
                  )}
                </label>

                <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={form.triageEnabled !== false}
                    onChange={(event) => setForm((old) => ({ ...old, triageEnabled: event.target.checked }))}
                    disabled={!editable || saving}
                  />
                  <span>
                    <span className="block font-medium text-slate-900">Require nurse triage before doctor consultation</span>
                    <span className="mt-1 block text-xs text-slate-500">When disabled, checked-in patients enter the assigned doctor queue directly.</span>
                  </span>
                </label>

                <label className="block text-sm font-medium text-slate-700">
                  Earliest appointment check-in (minutes)
                  <input className="field mt-1 max-w-xs" type="number" min="0" max="240" step="5" value={form.checkInEarlyMinutes ?? 30} onChange={(event) => setForm((old) => ({ ...old, checkInEarlyMinutes: Number(event.target.value) }))} disabled={!editable || saving}/>
                  <span className="mt-1 block text-xs font-normal text-slate-500">Staff can check in a scheduled appointment up to this many minutes before its start time. Walk-ins use the separate walk-in workflow.</span>
                </label>

                <div className="rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">
                  These preferences are used for clinic administration.
                  Changing them does not automatically convert existing
                  financial records or change saved appointment times.
                </div>
              </div>

              {/* Modal footer */}
              <div className="flex flex-col-reverse gap-2 border-t border-slate-200 bg-white px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={saving}
                  onClick={closeModal}
                >
                  Cancel
                </Button>

                <Button
                  type="submit"
                  loading={saving}
                  disabled={!editable}
                  icon={Save}
                >
                  Save settings
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
