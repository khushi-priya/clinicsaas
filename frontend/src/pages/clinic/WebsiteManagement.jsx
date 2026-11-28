import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, ImagePlus, Trash2, UploadCloud } from 'lucide-react';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import SuccessMessage from '../../components/common/SuccessMessage';
import ClinicImage from '../../components/common/ClinicImage';
import { clinicService } from '../../services/clinicService';
import { errorMessage } from '../../services/api';

const purposes = [
  ['logo', 'Clinic logo'], ['cover', 'Cover image'], ['banner', 'Homepage banner'], ['video', 'Homepage video'], ['gallery', 'Gallery photo'],
  ['speciality', 'Speciality image'], ['service', 'Service image'], ['doctor', 'Doctor profile photo'], ['employee', 'Employee profile photo'], ['branch', 'Branch photo'],
];

export default function WebsiteManagement() {
  const [profile, setProfile] = useState(null);
  const [assets, setAssets] = useState([]);
  const [readiness, setReadiness] = useState(null);
  const [storage, setStorage] = useState(null);
  const [mediaError, setMediaError] = useState('');
  const [readinessError, setReadinessError] = useState('');
  const [purpose, setPurpose] = useState('logo');
  const [relatedEntityId, setRelatedEntityId] = useState('');
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError(''); setMediaError(''); setReadinessError(''); setStorage(null); setReadiness(null); setAssets([]);
    const [profileResult, mediaResult, readinessResult, configResult] = await Promise.allSettled([
      clinicService.profile(), clinicService.media(), clinicService.websiteReadiness(), clinicService.mediaStatus(),
    ]);
    if (profileResult.status === 'fulfilled') setProfile(profileResult.value.data.profile);
    else setError(errorMessage(profileResult.reason));
    if (mediaResult.status === 'fulfilled') setAssets(mediaResult.value.data.assets);
    else setMediaError(errorMessage(mediaResult.reason));
    if (readinessResult.status === 'fulfilled') setReadiness(readinessResult.value.data.readiness);
    else setReadinessError(errorMessage(readinessResult.reason));
    if (configResult.status === 'fulfilled') setStorage(configResult.value.data.storage);
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  const upload = async (event) => {
    event.preventDefault(); if (!file) return;
    setBusy(true); setProgress(0); setError(''); setNotice('');
    try {
      await clinicService.uploadMedia(file, purpose, setProgress, relatedEntityId);
      setFile(null); event.target.reset(); setNotice('Image uploaded.'); await load();
    } catch (e) { setError(errorMessage(e)); }
    finally { setBusy(false); }
  };
  const remove = async (asset) => {
    if (!window.confirm('Delete this image from the clinic website?')) return;
    setError(''); setNotice('');
    try { await clinicService.deleteMedia(asset.id); setAssets((old) => old.filter((item) => item.id !== asset.id)); setNotice('Image deleted.'); }
    catch (e) { setError(errorMessage(e)); }
  };
  const publish = async () => {
    const next = !profile.websitePublished;
    if (next && !readiness?.ready) {
      const missing = readiness?.missing?.map((item) => item.label).join(', ');
      setError(missing ? `Complete these website requirements before publishing: ${missing}.` : 'Website requirements are still loading. Retry the checklist, then publish.');
      return;
    }
    if (!window.confirm(next ? 'Publish this clinic website now?' : 'Unpublish this clinic website?')) return;
    setBusy(true); setError(''); setNotice('');
    try { await clinicService.publishWebsite(next); setProfile((old) => ({ ...old, websitePublished: next })); setNotice(next ? 'Website published.' : 'Website unpublished.'); }
    catch (e) { setError(errorMessage(e)); }
    finally { setBusy(false); }
  };
  if (loading && !profile) return <LoadingSpinner />;
  if (!profile && error) return <div className="space-y-4"><ErrorMessage>{error}</ErrorMessage><Button variant="secondary" onClick={load}>Retry</Button></div>;
  const canPublish = Boolean(readiness?.ready);
  const publishUnavailable = !profile.websitePublished && (!readiness || !canPublish);
  const missingRequirements = readiness?.missing?.map((item) => item.label).join(', ');
  return <div className="mx-auto max-w-6xl space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-semibold text-slate-900">Website management</h1><p className="mt-1 text-sm text-slate-500">Manage your clinic’s public images and publication status.</p></div><div className="flex gap-2"><a className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700" href={`/clinic/${profile.slug}?preview=1`} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" />Preview</a><Button loading={busy} disabled={publishUnavailable} title={publishUnavailable ? (missingRequirements ? `Complete: ${missingRequirements}` : 'Loading website requirements…') : undefined} onClick={publish}>{profile.websitePublished ? 'Unpublish website' : 'Publish website'}</Button></div></header>
    <ErrorMessage>{error}</ErrorMessage><SuccessMessage>{notice}</SuccessMessage>
    {storage && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950" role="status"><p className="font-semibold">Local image storage is ready</p><p className="mt-1">Clinic images are stored by tenant on this backend. Cloudinary credentials are not required.</p></div>}
    {storage === null && <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950" role="status"><p className="font-semibold">Image storage status could not be checked</p><p className="mt-1">Retry to check uploads. Your saved clinic profile and publication status remain available.</p></div>}
    <section className="card grid gap-5 p-5 md:grid-cols-[1fr_auto] md:items-center"><div><p className="text-sm font-semibold text-slate-900">Publication</p><p className="mt-1 text-sm text-slate-500">{profile?.websitePublished ? 'Your clinic website is public.' : 'Your clinic website is private until you publish it.'}</p><p className="mt-2 break-all text-xs text-slate-500">URL: /clinic/{profile?.slug}</p>{publishUnavailable && missingRequirements && <p className="mt-2 text-sm text-amber-800">Complete before publishing: {missingRequirements}.</p>}</div><span className={`rounded-full px-3 py-1 text-xs font-semibold ${profile?.websitePublished ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{profile?.websitePublished ? 'Published' : 'Unpublished'}</span></section>
    <form className="card grid gap-4 p-5 md:grid-cols-[1fr_1fr_auto] md:items-end" onSubmit={upload}>
      <label className="text-sm font-medium text-slate-700">Media type<select className="field mt-1" value={purpose} onChange={(e) => { setPurpose(e.target.value); setRelatedEntityId(''); }}>{purposes.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
      <label className="text-sm font-medium text-slate-700">{purpose === 'video' ? 'Video file' : 'Image file'}<input className="field mt-1 file:mr-3 file:border-0 file:bg-transparent file:text-sm" type="file" accept={purpose === 'video' ? 'video/mp4,video/webm' : 'image/jpeg,image/png,image/webp'} onChange={(e) => setFile(e.target.files?.[0] || null)} required /></label>
      {['doctor', 'service', 'employee', 'branch'].includes(purpose) && <label className="text-sm font-medium text-slate-700">{purpose === 'doctor' ? 'Doctor membership ID' : purpose === 'service' ? 'Service ID' : purpose === 'employee' ? 'Employee membership ID' : 'Branch ID'}<input className="field mt-1" type="number" min="1" value={relatedEntityId} onChange={(e) => setRelatedEntityId(e.target.value)} required /></label>}
      <Button type="submit" icon={UploadCloud} loading={busy} disabled={!file || !storage?.configured} title={!storage?.configured ? 'Local media storage is unavailable.' : undefined}>Upload {purpose === 'video' ? 'video' : 'image'}</Button>
      {storage?.configured && <p className="text-xs text-slate-500 md:col-span-3">{purpose === 'video' ? 'MP4 or WebM · maximum 20 MB. Videos are stored in this clinic’s tenant folder and play muted on loop.' : 'JPG, PNG, or WebP · maximum 5 MB. Images are stored in this clinic’s tenant folder.'}</p>}
      {busy && <div className="md:col-span-3" role="status"><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-primary-600 transition-all" style={{ width: `${progress}%` }} /></div><p className="mt-1 text-xs text-slate-500">Uploading {progress}%</p></div>}
    </form>
    <section><div className="mb-3 flex items-center gap-2"><ImagePlus className="h-5 w-5 text-primary-700" /><h2 className="font-semibold text-slate-900">Clinic website images</h2></div>
      {mediaError && <ErrorMessage>{mediaError}</ErrorMessage>}
      {!assets.length ? <div className="card p-8 text-center text-sm text-slate-500">No website images or videos uploaded yet.</div> : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{assets.map((asset) => <article className="card overflow-hidden" key={asset.id}>{asset.purpose === 'video' ? <video src={asset.url} className="aspect-[4/3] w-full bg-slate-950 object-cover" controls playsInline preload="metadata" /> : <ClinicImage src={asset.url} alt={`${asset.purpose} for ${profile?.name}`} className="aspect-[4/3] w-full" imageClassName="h-full w-full object-cover" />}<div className="flex items-center justify-between gap-3 p-3"><div><p className="text-sm font-medium capitalize text-slate-800">{asset.purpose}{asset.relatedEntityId ? ` #${asset.relatedEntityId}` : ''}</p><p className="text-xs text-slate-500">{asset.originalFilename || asset.storedFilename || (asset.purpose === 'video' ? 'Clinic video' : 'Clinic image')} · {asset.bytes ? `${Math.ceil(asset.bytes / 1024)} KB` : asset.purpose === 'video' ? 'video' : 'image'}</p></div><Button variant="danger" size="sm" icon={Trash2} disabled={!storage?.configured} title={!storage?.configured ? 'Local image storage is unavailable.' : undefined} onClick={() => remove(asset)}>Delete</Button></div></article>)}</div>}
    </section>
    <section className="card p-5"><h2 className="font-semibold text-slate-900">Ready to publish</h2><p className="mt-1 text-sm text-slate-500">Publication checks saved clinic information, approval status, active branch, and uploaded logo and cover/banner images.</p>{readinessError ? <div className="mt-4"><ErrorMessage>{readinessError}</ErrorMessage><Button className="mt-2" variant="secondary" onClick={load}>Retry checklist</Button></div> : !readiness ? <p className="mt-4 text-sm text-slate-500">Website requirements could not be checked.</p> : <ul className="mt-4 grid gap-2 sm:grid-cols-2">{readiness.checks.map((check) => <li key={check.key} className={`rounded-lg px-3 py-2 text-sm ${check.complete ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'}`}>{check.complete ? '✓' : '•'} {check.label}</li>)}</ul>}</section>
  </div>;
}
