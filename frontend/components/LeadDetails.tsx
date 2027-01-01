'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Pencil, Trash2, ArrowLeft, ArrowRight, Clock3, Save, Send, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import CRMLayout from './CRMLayout';
import { useLanguage } from '../i18n/LanguageProvider';
import { translations } from '../i18n/translations';

type Company = { id: number; name: string };
type Lead = {
  id: number; company_id?: number | null; full_name: string; email?: string | null;
  phone?: string | null; company?: string | null; company_name?: string | null; telegram_chat_id?: string | null;
  source: string; message?: string | null; customer_need?: string | null;
  budget?: number | string | null; purchase_timeline?: string | null;
  status: string; priority: string; lead_score: number | null; ai_summary?: string | null;
  recommended_action?: string | null; assigned_to?: string | null;
  created_at: string; updated_at: string;
};
type Activity = { id: number; activity_type: string; description: string; created_at: string };
type ReviewTask = {
  id: number; title: string; description?: string | null; status: string;
  priority: 'low' | 'medium' | 'high'; due_at?: string | null; assigned_to?: string | null;
  review_decision?: string; delivery_status?: string; delivery_error?: string | null;
  reviewed_by?: string | null; reviewed_at?: string | null; review_channel?: string | null;
  review_recipient?: string | null;
};
type Details = { lead: Lead; activities: Activity[]; tasks: ReviewTask[] };
type ApiResult = { sent?: boolean | null; delivery_status?: string; warning?: string; diagnostic?: string; message?: string };

const stages = ['new', 'contacted', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/backend/${path}`, {
    ...init,
    cache: 'no-store',
    headers: {
      ...(init?.headers || {}),
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data && typeof data.detail === 'string' ? data.detail : 'Request failed';
    throw new Error(detail);
  }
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
  const [editForm, setEditForm] = useState({
    full_name: '', email: '', phone: '', company: '', company_id: '', message: '',
  });
  const date = (value: string) =>
    new Date(value).toLocaleString(language === 'fa' ? 'fa-IR' : 'en-US');

  const load = useCallback(async () => {
    try {
      const [data, companyRows] = await Promise.all([
        api<Details>(`leads/${id}`),
        api<Company[]>('companies'),
      ]);
      setDetails(data);
      setCompanies(companyRows);
      setStatus(data.lead.status);
      setEditForm({
        full_name: data.lead.full_name,
        email: data.lead.email || '',
        phone: data.lead.phone || '',
        company: data.lead.company || data.lead.company_name || '',
        company_id: data.lead.company_id ? String(data.lead.company_id) : '',
        message: data.lead.message || '',
      });
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : t('noLead'));
    }
  }, [id, t]);

  useEffect(() => { void load(); }, [load]);

  async function updateStatus() {
    if (!details) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await api(`leads/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setNotice(t('save'));
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('updateFailed'));
    } finally { setBusy(false); }
  }

  async function saveLead(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      await api(`leads/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          full_name: editForm.full_name,
          email: editForm.email || null,
          phone: editForm.phone || null,
          company: editForm.company || null,
          company_id: editForm.company_id ? Number(editForm.company_id) : null,
          message: editForm.message || null,
        }),
      });
      setEditing(false); setNotice(t('save')); await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('updateFailed'));
    } finally { setBusy(false); }
  }

  async function softDeleteLead() {
    if (!window.confirm(t('confirmDelete'))) return;
    setBusy(true); setError('');
    try {
      await api(`leads/${id}`, { method: 'DELETE' });
      router.push('/leads');
    } catch (e) {
      setError(e instanceof Error ? e.message : t('updateFailed'));
    } finally { setBusy(false); }
  }

  async function addActivity(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      await api(`leads/${id}/activities`, {
        method: 'POST',
        body: JSON.stringify({ activity_type: activityType, description }),
      });
      setDescription(''); setNotice(t('createdSuccessfully')); await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : t('createError'));
    } finally { setBusy(false); }
  }

  const lead = details?.lead;
  const reviewTasks = (details?.tasks || []).filter((task) =>
    task.status === 'pending'
    && task.review_decision === 'pending'
    && task.title.toLowerCase().includes('human review'),
  );

  return (
    <CRMLayout>
      <div className="module-header">
        <div>
          <div className="eyebrow">NORTHSTAR CRM / {t('leads')}</div>
          <h1>{lead?.full_name || t('leadDetails')}</h1>
          <p>{lead?.company_name || lead?.company || lead?.email || ''}</p>
        </div>
        <Link href="/leads" className="button-ghost">
          {language === 'fa' ? <ArrowRight size={15} /> : <ArrowLeft size={15} />} {t('back')}
        </Link>
      </div>

      {error && <div className="error-banner">{error}</div>}
      {notice && <div className="success-banner">{notice}</div>}

      {!lead ? (
        <div className="panel empty-state">{t('noLead')}</div>
      ) : (
        <div className="lead-detail-grid">
          <section className="panel detail-panel">
            <div className="panel-heading">
              <div><div className="eyebrow">{t('details')}</div><h2>{t('leadDetails')}</h2></div>
              <div className="row-actions">
                <button className="edit-icon" onClick={() => setEditing(!editing)} title={t('edit')} aria-label={t('edit')}>
                  <Pencil size={14} />
                </button>
                <button className="danger-icon" onClick={() => void softDeleteLead()} title={t('delete')} disabled={busy} aria-label={t('delete')}>
                  <Trash2 size={14} />
                </button>
                <span className={`status-pill ${lead.status}`}>{t(lead.status as keyof typeof translations.en)}</span>
              </div>
            </div>

            {editing ? (
              <form className="lead-edit-form" onSubmit={saveLead}>
                <label>{t('fullName')}<input required minLength={2} value={editForm.full_name} onChange={e => setEditForm({ ...editForm, full_name: e.target.value })} /></label>
                <label>{t('email')}<input type="email" value={editForm.email} onChange={e => setEditForm({ ...editForm, email: e.target.value })} /></label>
                <label>{t('phone')}<input value={editForm.phone} onChange={e => setEditForm({ ...editForm, phone: e.target.value })} /></label>
                <label>{t('company')}<input value={editForm.company} onChange={e => setEditForm({ ...editForm, company: e.target.value })} /></label>
                <label>{t('linkedCompany')}<select value={editForm.company_id} onChange={e => setEditForm({ ...editForm, company_id: e.target.value })}><option value="">{t('none')}</option>{companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
                <label>{t('message')}<textarea rows={3} value={editForm.message} onChange={e => setEditForm({ ...editForm, message: e.target.value })} /></label>
                <div className="modal-actions">
                  <button type="button" className="button-ghost" onClick={() => setEditing(false)}>{t('cancel')}</button>
                  <button className="button-primary" disabled={busy}>{t('save')}</button>
                </div>
              </form>
            ) : (
              <div className="detail-fields">
                <Detail label={t('fullName')} value={lead.full_name} />
                <Detail label={t('email')} value={lead.email} />
                <Detail label={t('phone')} value={lead.phone} />
                <Detail label={t('company')} value={lead.company_name || lead.company} />
                <Detail label={t('source')} value={lead.source} />
                <Detail label={t('priority')} value={t(lead.priority as keyof typeof translations.en)} />
                <Detail label={t('score')} value={lead.lead_score === null ? t('notScored') : `${lead.lead_score}/100`} />
                <Detail label={t('created')} value={date(lead.created_at)} />
                <Detail label={t('customerNeed')} value={lead.customer_need} />
                <Detail label={t('budget')} value={lead.budget == null ? null : String(lead.budget)} />
                <Detail label={t('purchaseTimeline')} value={lead.purchase_timeline} />
                <Detail label={t('assignedTo')} value={lead.assigned_to} />
              </div>
            )}
            {lead.message && <div className="detail-note"><b>{t('message')}</b><p>{lead.message}</p></div>}
            {lead.ai_summary && <div className="detail-note"><b>AI Summary</b><p>{lead.ai_summary}</p></div>}
            {lead.recommended_action && <div className="detail-note"><b>{t('recommendedAction')}</b><p>{lead.recommended_action}</p></div>}
            <div className="status-editor">
              <label>{t('stage')}<select value={status} onChange={e => setStatus(e.target.value)}>{stages.map(s => <option key={s} value={s}>{t(s as keyof typeof translations.en)}</option>)}</select></label>
              <button className="button-primary" disabled={busy} onClick={() => void updateStatus()}><Save size={15} /> {t('save')}</button>
            </div>
          </section>

          <div className="detail-right">
            <section className="panel detail-panel human-review-panel">
              <div className="panel-heading">
                <div><div className="eyebrow">{t('humanReview')}</div><h2>{t('pendingApprovals')}</h2></div>
                <ShieldCheck size={18} />
              </div>
              <p className="review-help">{t('humanReviewHelp')}</p>
              {reviewTasks.length === 0 ? (
                <div className="empty-state">{t('noPendingApprovals')}</div>
              ) : (
                <div className="review-task-list">
                  {reviewTasks.map(task => (
                    <HumanReviewTask
                      key={task.id}
                      task={task}
                      lead={lead}
                      onComplete={load}
                      onError={setError}
                      onNotice={setNotice}
                      date={date}
                    />
                  ))}
                </div>
              )}
            </section>

            <section className="panel detail-panel">
              <div className="panel-heading">
                <div><div className="eyebrow">NORTHSTAR TIMELINE</div><h2>{t('activities')}</h2></div>
                <Clock3 size={17} />
              </div>
              <form className="activity-form" onSubmit={addActivity}>
                <select value={activityType} onChange={e => setActivityType(e.target.value)}>
                  <option value="note">{t('note')}</option>
                  <option value="call">{t('call')}</option>
                  <option value="meeting">{t('meeting')}</option>
                  <option value="email">{t('emailActivity')}</option>
                  <option value="message">{t('messageActivity')}</option>
                </select>
                <textarea rows={3} required value={description} onChange={e => setDescription(e.target.value)} placeholder={t('description')} />
                <button className="button-primary" disabled={busy || !description.trim()}><Send size={14} /> {t('addActivity')}</button>
              </form>
              <div className="activity-list">
                {(details?.activities || []).map(item => (
                  <div className="activity-item" key={item.id}>
                    <span className="activity-marker"><Clock3 size={14} /></span>
                    <div>
                      <b>{t(item.activity_type === 'email' ? 'emailActivity' : item.activity_type === 'call' ? 'call' : item.activity_type === 'meeting' ? 'meeting' : item.activity_type === 'message' ? 'messageActivity' : item.activity_type === 'system' ? 'system' : 'note')}</b>
                      <small>{date(item.created_at)}</small>
                      <p>{item.description}</p>
                    </div>
                  </div>
                ))}
                {(details?.activities || []).length === 0 && <div className="empty-state">{t('noActivities')}</div>}
              </div>
            </section>
          </div>
        </div>
      )}
    </CRMLayout>
  );
}

function HumanReviewTask({
  task, lead, onComplete, onError, onNotice, date,
}: {
  task: ReviewTask; lead: Lead; onComplete: () => Promise<void>;
  onError: (message: string) => void; onNotice: (message: string) => void;
  date: (value: string) => string;
}) {
  const { t, language } = useLanguage();
  const [channel, setChannel] = useState<'email' | 'telegram'>(lead.email ? 'email' : 'telegram');
  const [recipient, setRecipient] = useState(lead.email || lead.telegram_chat_id || '');
  const [message, setMessage] = useState(
    `Hello ${lead.full_name}, thank you for your interest. We would be happy to arrange a product consultation. Please let us know your preferred time.`,
  );
  const [reviewedBy, setReviewedBy] = useState('Workspace Admin');
  const [decisionNote, setDecisionNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState('');

  function changeChannel(next: 'email' | 'telegram') {
    setChannel(next);
    setRecipient(next === 'email' ? (lead.email || '') : (lead.telegram_chat_id || ''));
    setLocalError('');
  }

  async function decide(decision: 'approved' | 'rejected') {
    setBusy(true); setLocalError(''); onError(''); onNotice('');
    try {
      const result = await api<ApiResult>(`tasks/${task.id}/decision`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          reviewed_by: reviewedBy.trim(),
          decision_note: decisionNote.trim() || null,
          ...(decision === 'approved' ? {
            channel,
            recipient: recipient.trim(),
            message: message.trim(),
          } : {}),
        }),
      });
      if (decision === 'rejected') {
        onNotice(t('reviewRejected'));
      } else if (result.delivery_status === 'sent' && result.sent === true) {
        onNotice(t('customerMessageSent'));
      } else {
        onNotice([result.warning || t('deliveryNeedsChecking'), result.diagnostic].filter(Boolean).join(' — '));
      }
      await onComplete();
    } catch (e) {
      const text = e instanceof Error ? e.message : t('reviewFailed');
      setLocalError(text);
      onError(text);
    } finally { setBusy(false); }
  }

  return (
    <div className="review-task-card">
      <div className="review-task-heading">
        <div><b>{task.title}</b><small>{t('taskId')}: #{task.id}{task.due_at ? ` · ${date(task.due_at)}` : ''}</small></div>
        <span className={`priority ${task.priority}`}>{t(task.priority as keyof typeof translations.en)}</span>
      </div>
      {task.description && <p className="review-task-description">{task.description}</p>}
      <label>{t('reviewedBy')}<input value={reviewedBy} onChange={e => setReviewedBy(e.target.value)} required minLength={2} /></label>
      <label>{t('deliveryChannel')}
        <select value={channel} onChange={e => changeChannel(e.target.value as 'email' | 'telegram')}>
          <option value="email">Email</option>
          <option value="telegram">Telegram</option>
        </select>
      </label>
      <label>{t('recipient')}
        <input
          value={recipient}
          onChange={e => setRecipient(e.target.value)}
          placeholder={channel === 'email' ? t('customerEmail') : t('telegramChatId')}
          inputMode={channel === 'telegram' ? 'numeric' : 'email'}
        />
      </label>
      <label>{t('customerReply')}<textarea rows={4} value={message} onChange={e => setMessage(e.target.value)} /></label>
      <label>{t('decisionNote')}<textarea rows={2} value={decisionNote} onChange={e => setDecisionNote(e.target.value)} placeholder={t('optional')} /></label>
      {localError && <div className="error-banner review-error">{localError}</div>}
      <div className="review-actions">
        <button type="button" className="button-ghost" disabled={busy || reviewedBy.trim().length < 2} onClick={() => void decide('rejected')}>
          {t('rejectReview')}
        </button>
        <button
          type="button"
          className="button-primary"
          disabled={busy || reviewedBy.trim().length < 2 || !message.trim() || !recipient.trim() || (channel === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient.trim())) || (channel === 'telegram' && !/^-?\d+$/.test(recipient.trim()))}
          onClick={() => void decide('approved')}
        >
          <Send size={14} /> {busy ? t('sending') : t('approveAndSend')}
        </button>
      </div>
      <small className="review-safety-note">{language === 'fa' ? 'ارسال فقط پس از تأیید صریح ادمین انجام می‌شود.' : 'The customer message is sent only after explicit admin approval.'}</small>
    </div>
  );
}

function Detail({ label, value }: { label: string; value?: string | number | null }) {
  return <div className="detail-field"><small>{label}</small><b>{value || '—'}</b></div>;
}
