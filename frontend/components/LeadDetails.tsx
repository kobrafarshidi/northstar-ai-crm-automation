'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Pencil, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Clock3, Save, Send } from 'lucide-react';
import CRMLayout from './CRMLayout';
import { useLanguage } from '../i18n/LanguageProvider';
import { translations } from '../i18n/translations';

type Company = { id: number; name: string };
type Lead = { id: number; company_id?: number | null; full_name: string; email?: string | null; phone?: string | null; company?: string | null; company_name?: string | null; source: string; message?: string | null; customer_need?: string | null; budget?: number | string | null; purchase_timeline?: string | null; status: string; priority: string; lead_score: number | null; ai_summary?: string | null; recommended_action?: string | null; assigned_to?: string | null; created_at: string; updated_at: string };
type Activity = { id: number; activity_type: string; description: string; created_at: string };
type ReviewTask = { id: number; title: string; status: string; review_decision?: string; delivery_status?: string; due_at?: string | null };
type Details = { lead: Lead; activities: Activity[]; tasks: ReviewTask[] };

const stages = ['new', 'contacted', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];
async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/backend/${path}`, { ...init, cache: 'no-store', headers: { ...(init?.headers || {}), ...(init?.body ? { 'Content-Type': 'application/json' } : {}) } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || 'Request failed');
  return data as T;
}

export default function LeadDetails({ id }: { id: string }) {
  const { t, language } = useLanguage();
  const router = useRouter();
  const [details, setDetails] = useState<Details | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [status, setStatus] = useState('new');
  const [activityType, setActivityType] = useState('note');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({ full_name: '', email: '', phone: '', company: '', company_id: '', message: '' });
  const date = (value: string) => new Date(value).toLocaleString(language === 'fa' ? 'fa-IR' : 'en-US');

  const load = useCallback(async () => {
    try {
      const [data, companyRows] = await Promise.all([api<Details>(`leads/${id}`), api<Company[]>('companies')]);
      setDetails(data); setCompanies(companyRows); setStatus(data.lead.status); setEditForm({ full_name: data.lead.full_name, email: data.lead.email || '', phone: data.lead.phone || '', company: data.lead.company || data.lead.company_name || '', company_id: data.lead.company_id ? String(data.lead.company_id) : '', message: data.lead.message || '' }); setError('');
    } catch (e) { setError(e instanceof Error ? e.message : t('noLead')); }
  }, [id, t]);

  useEffect(() => { void load(); }, [load]);

  async function updateStatus() {
    if (!details) return;
    setBusy(true); setError('');
    try { await api(`leads/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }); setNotice(t('save')); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : t('updateFailed')); }
    finally { setBusy(false); }
  }

  async function saveLead(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      await api(`leads/${id}`, { method: 'PATCH', body: JSON.stringify({ full_name: editForm.full_name, email: editForm.email || null, phone: editForm.phone || null, company: editForm.company || null, company_id: editForm.company_id ? Number(editForm.company_id) : null, message: editForm.message || null }) });
      setEditing(false); setNotice(t('save')); await load();
    } catch (e) { setError(e instanceof Error ? e.message : t('updateFailed')); }
    finally { setBusy(false); }
  }

  async function softDeleteLead() {
    if (!window.confirm(t('confirmDelete'))) return;
    setBusy(true);
    try { await api(`leads/${id}`, { method: 'DELETE' }); router.push('/leads'); }
    catch (e) { setError(e instanceof Error ? e.message : t('updateFailed')); }
    finally { setBusy(false); }
  }

  async function addActivity(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      await api(`leads/${id}/activities`, { method: 'POST', body: JSON.stringify({ activity_type: activityType, description }) });
      setDescription(''); setNotice(t('createdSuccessfully')); await load();
    } catch (e) { setError(e instanceof Error ? e.message : t('createError')); }
    finally { setBusy(false); }
  }

  const lead = details?.lead;
  return <CRMLayout>
    <div className="module-header"><div><div className="eyebrow">NORTHSTAR CRM / {t('leads')}</div><h1>{lead?.full_name || t('leadDetails')}</h1><p>{lead?.company_name || lead?.company || lead?.email || ''}</p></div><Link href="/leads" className="button-ghost">{language === 'fa' ? <ArrowRight size={15} /> : <ArrowLeft size={15} />} {t('back')}</Link></div>
    {error && <div className="error-banner">{error}</div>}{notice && <div className="success-banner">{notice}</div>}
    {!lead ? <div className="panel empty-state">{t('noLead')}</div> : <div className="lead-detail-grid">
      <section className="panel detail-panel"><div className="panel-heading"><div><div className="eyebrow">{t('details')}</div><h2>{t('leadDetails')}</h2></div><div className="row-actions"><button className="edit-icon" onClick={() => setEditing(!editing)} title={t('edit')}><Pencil size={14} /></button><button className="danger-icon" onClick={() => void softDeleteLead()} title={t('delete')} disabled={busy}><Trash2 size={14} /></button><span className={`status-pill ${lead.status}`}>{t(lead.status as keyof typeof translations.en)}</span></div></div>
        {editing ? <form className="lead-edit-form" onSubmit={saveLead}><label>{t('fullName')}<input required minLength={2} value={editForm.full_name} onChange={e => setEditForm({ ...editForm, full_name: e.target.value })} /></label><label>{t('email')}<input type="email" value={editForm.email} onChange={e => setEditForm({ ...editForm, email: e.target.value })} /></label><label>{t('phone')}<input value={editForm.phone} onChange={e => setEditForm({ ...editForm, phone: e.target.value })} /></label><label>{t('company')}<input value={editForm.company} onChange={e => setEditForm({ ...editForm, company: e.target.value })} /></label><label>{t('linkedCompany')}<select value={editForm.company_id} onChange={e => setEditForm({ ...editForm, company_id: e.target.value })}><option value="">{t('none')}</option>{companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>{t('message')}<textarea rows={3} value={editForm.message} onChange={e => setEditForm({ ...editForm, message: e.target.value })} /></label><div className="modal-actions"><button type="button" className="button-ghost" onClick={() => setEditing(false)}>{t('cancel')}</button><button className="button-primary" disabled={busy}>{t('save')}</button></div></form> : <div className="detail-fields"><Detail label={t('fullName')} value={lead.full_name} /><Detail label={t('email')} value={lead.email} /><Detail label={t('phone')} value={lead.phone} /><Detail label={t('company')} value={lead.company_name || lead.company} /><Detail label={t('source')} value={lead.source} /><Detail label={t('priority')} value={lead.priority} /><Detail label={t('score')} value={lead.lead_score === null ? t('notScored') : `${lead.lead_score}/100`} /><Detail label={t('created')} value={date(lead.created_at)} />
        </div>}
        {lead.message && <div className="detail-note"><b>{t('message')}</b><p>{lead.message}</p></div>}
        {lead.ai_summary && <div className="detail-note"><b>AI Summary</b><p>{lead.ai_summary}</p></div>}
        {details.tasks.length > 0 && <div className="detail-note"><b>{language === 'fa' ? 'وظایف و تأییدهای مرتبط' : 'Related tasks & approvals'}</b><div className="related-task-list">{details.tasks.map(task => <Link href={`/tasks/${task.id}`} key={task.id} className="related-task"><span><b>{task.title}</b><small>{task.review_decision || task.status} · {task.delivery_status || '—'}</small></span><ArrowUpRight size={14}/></Link>)}</div></div>}
        <div className="status-editor"><label>{t('stage')}<select value={status} onChange={e => setStatus(e.target.value)}>{stages.map(s => <option key={s} value={s}>{t(s as keyof typeof translations.en)}</option>)}</select></label><button className="button-primary" disabled={busy} onClick={() => void updateStatus()}><Save size={15} /> {t('save')}</button></div>
      </section>
      <div className="detail-right"><section className="panel detail-panel"><div className="panel-heading"><div><div className="eyebrow">NORTHSTAR TIMELINE</div><h2>{t('activities')}</h2></div><Clock3 size={17} /></div>
        <form className="activity-form" onSubmit={addActivity}><select value={activityType} onChange={e => setActivityType(e.target.value)}><option value="note">{t('note')}</option><option value="call">{t('call')}</option><option value="meeting">{t('meeting')}</option><option value="email">{t('emailActivity')}</option><option value="message">{t('messageActivity')}</option></select><textarea rows={3} required value={description} onChange={e => setDescription(e.target.value)} placeholder={t('description')} /><button className="button-primary" disabled={busy || !description.trim()}><Send size={14} /> {t('addActivity')}</button></form>
        <div className="activity-list">{details.activities.map(item => <div className="activity-item" key={item.id}><span className="activity-marker"><Clock3 size={14} /></span><div><b>{t(item.activity_type === 'email' ? 'emailActivity' : item.activity_type === 'call' ? 'call' : item.activity_type === 'meeting' ? 'meeting' : item.activity_type === 'message' ? 'messageActivity' : item.activity_type === 'system' ? 'system' : 'note')}</b><small>{date(item.created_at)}</small><p>{item.description}</p></div></div>)}{details.activities.length === 0 && <div className="empty-state">{t('noActivities')}</div>}</div>
      </section></div>
    </div>}
  </CRMLayout>;
}
function Detail({ label, value }: { label: string; value?: string | number | null }) { return <div className="detail-field"><small>{label}</small><b>{value || '—'}</b></div>; }
