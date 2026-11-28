import { useCallback, useEffect, useState } from 'react';
import { LifeBuoy, MessageCircle, Plus, RefreshCw, Send } from 'lucide-react';
import Button from '../../components/common/Button';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { clinicService } from '../../services/clinicService';
import { errorMessage } from '../../services/api';

export default function SupportTickets() {
  const [items, setItems] = useState([]);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState({ subject: '', description: '', priority: 'normal' });
  const [reply, setReply] = useState('');
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { const result = await clinicService.clinicSupportTickets({ limit: 50 }); setItems(result.data.items || []); }
    catch (e) { setError(errorMessage(e)); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const openTicket = async (id) => {
    setError('');
    try { const result = await clinicService.clinicSupportTicket(id); setSelected(result.data); }
    catch (e) { setError(errorMessage(e)); }
  };
  const createTicket = async (event) => {
    event.preventDefault(); setSaving(true); setError('');
    try { const result = await clinicService.createClinicSupportTicket(form); setForm({ subject: '', description: '', priority: 'normal' }); setCreating(false); await load(); await openTicket(result.data.id); }
    catch (e) { setError(errorMessage(e)); }
    finally { setSaving(false); }
  };
  const sendReply = async (event) => {
    event.preventDefault(); if (!selected || reply.trim().length < 2) return;
    setSaving(true); setError('');
    try { const result = await clinicService.replyClinicSupportTicket(selected.id, { body: reply }); setSelected(result.data); setReply(''); await load(); }
    catch (e) { setError(errorMessage(e)); }
    finally { setSaving(false); }
  };
  return <main className="space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-primary-50 text-primary-700"><LifeBuoy className="h-5 w-5"/></span><div><h1 className="text-2xl font-semibold text-slate-900">Support</h1><p className="text-sm text-slate-500">Contact ClinicSuite support and track your clinic’s requests.</p></div></div><div className="flex gap-2"><Button variant="secondary" icon={RefreshCw} onClick={load} disabled={loading}>Refresh</Button><Button icon={Plus} onClick={() => { setSelected(null); setCreating(true); }}>New ticket</Button></div></header>
    <ErrorMessage>{error}</ErrorMessage>
    {creating && <form onSubmit={createTicket} className="card grid gap-4 p-5 sm:grid-cols-2"><h2 className="font-semibold sm:col-span-2">Create support ticket</h2><label className="text-sm font-medium">Subject<input className="field mt-1" minLength={3} maxLength={180} required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}/></label><label className="text-sm font-medium">Priority<select className="field mt-1" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>{['low','normal','high','urgent'].map((p) => <option key={p} value={p}>{p[0].toUpperCase()+p.slice(1)}</option>)}</select></label><label className="text-sm font-medium sm:col-span-2">Description<textarea className="field mt-1 min-h-28" minLength={10} maxLength={10000} required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}/></label><div className="flex justify-end gap-2 sm:col-span-2"><Button type="button" variant="secondary" onClick={() => setCreating(false)}>Cancel</Button><Button type="submit" loading={saving}>Submit ticket</Button></div></form>}
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]"><section className="card overflow-hidden"><div className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold">Your tickets</h2></div>{loading ? <div className="p-8"><LoadingSpinner/></div> : !items.length ? <div className="p-10 text-center"><MessageCircle className="mx-auto h-8 w-8 text-slate-300"/><p className="mt-2 font-medium text-slate-700">No support tickets yet</p><p className="mt-1 text-sm text-slate-500">Create a ticket to contact the support team.</p></div> : <ul className="divide-y divide-slate-100">{items.map((ticket) => <li key={ticket.id}><button className={`w-full px-5 py-4 text-left hover:bg-slate-50 ${selected?.id === ticket.id ? 'bg-primary-50/60' : ''}`} onClick={() => openTicket(ticket.id)}><span className="flex justify-between gap-3"><span className="font-medium text-slate-900">{ticket.subject}</span><span className="text-xs capitalize text-slate-600">{ticket.status.replaceAll('_',' ')}</span></span><span className="mt-1 block text-xs text-slate-500">{ticket.ticketNumber} · Updated {new Date(ticket.updatedAt).toLocaleString()}</span></button></li>)}</ul>}</section>
    <section className="card min-h-72 overflow-hidden">{!selected ? <div className="grid min-h-72 place-items-center p-8 text-center text-sm text-slate-500">Select a ticket to view its conversation.</div> : <><header className="border-b border-slate-100 p-5"><p className="text-xs text-slate-500">{selected.ticketNumber} · <span className="capitalize">{selected.status.replaceAll('_',' ')}</span></p><h2 className="mt-1 text-lg font-semibold">{selected.subject}</h2></header><div className="max-h-[50vh] space-y-4 overflow-y-auto p-5"><article className="rounded-xl bg-slate-50 p-4"><p className="mb-2 text-xs font-medium text-slate-500">{selected.creator?.name || 'You'} · {new Date(selected.createdAt).toLocaleString()}</p><p className="whitespace-pre-wrap text-sm text-slate-700">{selected.description}</p></article>{(selected.replies || []).map((item) => <article className="rounded-xl border border-slate-100 p-4" key={item.id}><p className="mb-2 text-xs font-medium text-slate-500">{item.author?.name || 'Support'} · {new Date(item.createdAt).toLocaleString()}</p><p className="whitespace-pre-wrap text-sm text-slate-700">{item.body}</p></article>)}</div>{!['closed','resolved'].includes(selected.status) && <form onSubmit={sendReply} className="flex gap-2 border-t border-slate-100 p-4"><textarea aria-label="Reply" className="field min-h-11 flex-1" minLength={2} maxLength={10000} required placeholder="Write a reply…" value={reply} onChange={(e) => setReply(e.target.value)}/><Button type="submit" icon={Send} loading={saving}>Reply</Button></form>}</>}</section></div>
  </main>;
}
