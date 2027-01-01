'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowUpRight, Building2, Check, CirclePlus, Clock3, Filter, RefreshCw, Save, Search, Trash2, Users } from 'lucide-react';
import CRMLayout from './CRMLayout';
import { useLanguage } from '../i18n/LanguageProvider';
import { translations } from '../i18n/translations';

type Section = 'leads' | 'crm' | 'tasks' | 'pipeline' | 'activities';
type Lead = { id: number; full_name: string; email?: string | null; phone?: string | null; company?: string | null; company_name?: string | null; source: string; status: string; priority: string; lead_score: number | null; created_at: string };
type Company = { id: number; name: string; industry?: string | null; website?: string | null; email?: string | null; phone?: string | null };
type Contact = { id: number; full_name: string; email?: string | null; phone?: string | null; job_title?: string | null; company_id?: number | null; company_name?: string | null };
type Task = { id: number; title: string; description?: string | null; lead_id?: number | null; lead_name?: string | null; due_at?: string | null; priority: string; status: string; assigned_to?: string | null };
type Activity = { id: number; lead_id: number; lead_name: string; activity_type: string; description: string; created_at: string };

const stages = ['new', 'contacted', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/backend/${path}`, { ...init, cache: 'no-store', headers: { ...(init?.headers || {}), ...(init?.body ? { 'Content-Type': 'application/json' } : {}) } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || data.message || `Request failed (${response.status})`);
  return data as T;
}

export default function CRMWorkspace({ section }: { section: Section }) {
  const { t, language } = useLanguage();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [taskStatusFilter, setTaskStatusFilter] = useState('');
  const [crmTab, setCrmTab] = useState<'companies' | 'contacts'>('companies');
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState<Record<string, string>>({});
  const [editTarget, setEditTarget] = useState<{ kind: 'company' | 'contact' | 'task'; id: number } | null>(null);

  const refresh = useCallback(async () => {
    setError('');
    try {
      if (section === 'leads') {
        const qs = new URLSearchParams(); if (query) qs.set('q', query); if (statusFilter) qs.set('status', statusFilter);
        const [leadRows, companyRows] = await Promise.all([request<Lead[]>(`leads?${qs.toString()}`), request<Company[]>('companies')]);
        setLeads(leadRows); setCompanies(companyRows);
      } else if (section === 'pipeline') {
        const data = await request<{ leads: Lead[] }> ('pipeline'); setLeads(data.leads);
      } else if (section === 'crm') {
        const [co, ct] = await Promise.all([request<Company[]>('companies'), request<Contact[]>('contacts')]);
        setCompanies(co); setContacts(ct);
      } else if (section === 'tasks') {
        const taskQuery = taskStatusFilter ? `tasks?status=${encodeURIComponent(taskStatusFilter)}` : 'tasks';
        const [taskRows, leadRows] = await Promise.all([request<Task[]>(taskQuery), request<Lead[]>('leads')]);
        setTasks(taskRows); setLeads(leadRows);
      } else if (section === 'activities') {
        setActivities(await request<Activity[]>('activities'));
      }
    } catch (e) { setError(e instanceof Error ? e.message : t('apiError')); }
  }, [section, query, statusFilter, taskStatusFilter, t]);

  useEffect(() => { const timer = setTimeout(() => { void refresh(); }, 180); return () => clearTimeout(timer); }, [refresh]);

  function openCreate() {
    setForm({ full_name: '', name: '', email: '', phone: '', company: '', company_id: '', lead_id: '', source: 'manual', message: '', title: '', description: '', due_at: '', priority: 'medium', assigned_to: '', industry: '', website: '', job_title: '' });
    setEditTarget(null); setNotice(''); setShowForm(true);
  }

  async function submitForm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      if (editTarget) {
        const path = editTarget.kind === 'company' ? `companies/${editTarget.id}` : editTarget.kind === 'contact' ? `contacts/${editTarget.id}` : `tasks/${editTarget.id}`;
        const payload = editTarget.kind === 'company' ? { name: form.name, industry: form.industry || null, website: form.website || null, email: form.email || null, phone: form.phone || null } : editTarget.kind === 'contact' ? { full_name: form.full_name, email: form.email || null, phone: form.phone || null, job_title: form.job_title || null, company_id: form.company_id ? Number(form.company_id) : null } : { title: form.title, description: form.description || null, lead_id: form.lead_id ? Number(form.lead_id) : null, due_at: form.due_at ? new Date(form.due_at).toISOString() : null, priority: form.priority, assigned_to: form.assigned_to || null };
        await request(path, { method: 'PATCH', body: JSON.stringify(payload) });
      } else if (section === 'leads') {
        await request('leads', { method: 'POST', body: JSON.stringify({ full_name: form.full_name, email: form.email || null, phone: form.phone || null, company: form.company || null, company_id: form.company_id ? Number(form.company_id) : null, source: form.source, message: form.message || null }) });
      } else if (section === 'tasks') {
        await request('tasks', { method: 'POST', body: JSON.stringify({ title: form.title, description: form.description || null, lead_id: form.lead_id ? Number(form.lead_id) : null, due_at: form.due_at ? new Date(form.due_at).toISOString() : null, priority: form.priority, assigned_to: form.assigned_to || null }) });
      } else if (section === 'crm' && crmTab === 'companies') {
        await request('companies', { method: 'POST', body: JSON.stringify({ name: form.name, industry: form.industry || null, website: form.website || null, email: form.email || null, phone: form.phone || null }) });
      } else if (section === 'crm' && crmTab === 'contacts') {
        await request('contacts', { method: 'POST', body: JSON.stringify({ full_name: form.full_name, email: form.email || null, phone: form.phone || null, job_title: form.job_title || null, company_id: form.company_id ? Number(form.company_id) : null }) });
      }
      setShowForm(false); setEditTarget(null); setNotice(t('createdSuccessfully')); await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : t('createError')); }
    finally { setBusy(false); }
  }

  async function updateLeadStatus(id: number, nextStatus: string) {
    try { await request(`leads/${id}`, { method: 'PATCH', body: JSON.stringify({ status: nextStatus }) }); await refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : t('updateFailed')); }
  }

  function beginEdit(kind: 'company' | 'contact' | 'task', record: Company | Contact | Task) {
    setEditTarget({ kind, id: record.id });
    if (kind === 'company') {
      const c = record as Company;
      setForm({ name: c.name, industry: c.industry || '', website: c.website || '', email: c.email || '', phone: c.phone || '' });
    } else if (kind === 'contact') {
      const c = record as Contact;
      setForm({ full_name: c.full_name, email: c.email || '', phone: c.phone || '', job_title: c.job_title || '', company_id: c.company_id ? String(c.company_id) : '' });
    } else {
      const task = record as Task;
      setForm({ title: task.title, description: task.description || '', lead_id: task.lead_id ? String(task.lead_id) : '', due_at: task.due_at ? new Date(task.due_at).toISOString().slice(0,16) : '', priority: task.priority, assigned_to: task.assigned_to || '' });
    }
    setNotice(''); setShowForm(true);
  }

  async function deleteRecord(kind: 'companies' | 'contacts' | 'tasks', id: number) {
    const ok = window.confirm(t('confirmDelete')); if (!ok) return;
    try { await request(`${kind}/${id}`, { method: 'DELETE' }); setNotice(t('deletedSuccessfully')); await refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : t('updateFailed')); }
  }

  async function completeTask(task: Task) {
    try { await request(`tasks/${task.id}`, { method: 'PATCH', body: JSON.stringify({ status: task.status === 'completed' ? 'pending' : 'completed' }) }); await refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : t('updateFailed')); }
  }

  const title = t(section);
  const date = (value?: string | null) => value ? new Date(value).toLocaleString(language === 'fa' ? 'fa-IR' : 'en-US') : '—';
  const stageLabel = (stage: string) => t(stage as keyof typeof translations.en);
  const taskStatusLabel = (value: string) => {
    const keys: Record<string, keyof typeof translations.en> = { in_progress: 'inProgress', pending: 'pending', completed: 'completed', cancelled: 'cancelled' };
    return t(keys[value] || 'pending');
  };

  return (
    <CRMLayout>
      <div className="module-header">
        <div><div className="eyebrow">NORTHSTAR WORKSPACE / CRM</div><h1>{title}</h1><p>{section === 'pipeline' ? t('stage') : t('manage')}</p></div>
        <div className="module-actions"><button className="icon-button" onClick={() => void refresh()} title={t('refresh')}><RefreshCw size={16} /></button>
          {(section === 'leads' || section === 'tasks' || section === 'crm') && <button className="button-primary" onClick={openCreate}><CirclePlus size={16} /> {section === 'leads' ? t('addLead') : section === 'tasks' ? t('createTask') : t('add')}</button>}
        </div>
      </div>
      {error && <div className="error-banner">{error}</div>}{notice && <div className="success-banner">{notice}</div>}

      {section === 'leads' && <section className="panel module-panel">
        <div className="module-toolbar"><div className="search-box"><Search size={15} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder={t('search')} /></div><div className="filter-box"><Filter size={14} /><select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}><option value="">{t('allStatuses')}</option>{stages.map(s => <option value={s} key={s}>{stageLabel(s)}</option>)}</select></div></div>
        <div className="data-table-wrap"><table className="data-table"><thead><tr><th>{t('name')}</th><th>{t('company')}</th><th>{t('source')}</th><th>{t('status')}</th><th>{t('priority')}</th><th>{t('score')}</th><th>{t('created')}</th></tr></thead><tbody>
          {leads.map(lead => <tr key={lead.id}><td><Link className="record-link" href={`/leads/${lead.id}`}>{lead.full_name}<small>{lead.email || lead.phone || ''}</small></Link></td><td>{lead.company_name || lead.company || '—'}</td><td>{lead.source}</td><td><select className="inline-select" value={lead.status} onChange={e => void updateLeadStatus(lead.id, e.target.value)}>{stages.map(s => <option value={s} key={s}>{stageLabel(s)}</option>)}</select></td><td>{lead.priority}</td><td>{lead.lead_score ?? '—'}</td><td>{date(lead.created_at)}</td></tr>)}
          {leads.length === 0 && <tr><td colSpan={7} className="empty-state">{t('noRecords')}</td></tr>}
        </tbody></table></div>
      </section>}

      {section === 'pipeline' && <div className="pipeline-board">{stages.map(stage => {
        const group = leads.filter(lead => lead.status === stage);
        return <section className="pipeline-column" key={stage}><div className="pipeline-column-head"><b>{stageLabel(stage)}</b><span>{group.length}</span></div>{group.map(lead => <Link href={`/leads/${lead.id}`} className="pipeline-lead" key={lead.id}><b>{lead.full_name}</b><small>{lead.company || lead.email || '—'}</small><span>{lead.lead_score === null ? t('notScored') : `${t('score')}: ${lead.lead_score}`}</span></Link>)}{group.length === 0 && <div className="pipeline-empty">—</div>}</section>;
      })}</div>}

      {section === 'crm' && <section className="panel module-panel"><div className="module-tabs"><button className={crmTab === 'companies' ? 'active' : ''} onClick={() => setCrmTab('companies')}><Building2 size={15} /> {t('companiesTab')} ({companies.length})</button><button className={crmTab === 'contacts' ? 'active' : ''} onClick={() => setCrmTab('contacts')}><Users size={15} /> {t('contactsTab')} ({contacts.length})</button></div>
        {crmTab === 'companies' ? <div className="data-table-wrap"><table className="data-table"><thead><tr><th>{t('companyName')}</th><th>{t('industry')}</th><th>{t('email')}</th><th>{t('phone')}</th><th>{t('websiteUrl')}</th><th>{t('actions')}</th></tr></thead><tbody>{companies.map(c => <tr key={c.id}><td>{c.name}</td><td>{c.industry || '—'}</td><td>{c.email || '—'}</td><td>{c.phone || '—'}</td><td>{c.website || '—'}</td><td><div className="row-actions"><button className="edit-icon" onClick={() => beginEdit('company', c)} title={t('edit')}><Save size={14} /></button><button className="danger-icon" onClick={() => void deleteRecord('companies', c.id)} title={t('delete')}><Trash2 size={14} /></button></div></td></tr>)}{companies.length === 0 && <tr><td colSpan={6} className="empty-state">{t('noRecords')}</td></tr>}</tbody></table></div>
        : <div className="data-table-wrap"><table className="data-table"><thead><tr><th>{t('name')}</th><th>{t('jobTitle')}</th><th>{t('email')}</th><th>{t('phone')}</th><th>{t('actions')}</th></tr></thead><tbody>{contacts.map(c => <tr key={c.id}><td>{c.full_name}</td><td>{c.job_title || '—'}</td><td>{c.email || '—'}</td><td>{c.phone || '—'}</td><td><div className="row-actions"><button className="edit-icon" onClick={() => beginEdit('contact', c)} title={t('edit')}><Save size={14} /></button><button className="danger-icon" onClick={() => void deleteRecord('contacts', c.id)} title={t('delete')}><Trash2 size={14} /></button></div></td></tr>)}{contacts.length === 0 && <tr><td colSpan={5} className="empty-state">{t('noRecords')}</td></tr>}</tbody></table></div>}</section>}

      {section === 'tasks' && <section className="panel module-panel">
        <div className="module-toolbar"><h2>{t('allTasks')} ({tasks.length})</h2><div className="filter-box"><Filter size={14} /><select value={taskStatusFilter} onChange={e => setTaskStatusFilter(e.target.value)}><option value="">{t('allTasks')}</option><option value="pending">{t('pending')}</option><option value="in_progress">{t('inProgress')}</option><option value="completed">{t('completed')}</option><option value="cancelled">{t('cancelled')}</option></select></div></div>
        <div className="task-list">{tasks.map(task => <div className="task-list-row" key={task.id}>
          <button className={`task-complete ${task.status === 'completed' ? 'done' : ''}`} onClick={() => void completeTask(task)} title={t('markComplete')}><Check size={15} /></button>
          <div className="task-list-main"><Link className="task-title-link" href={`/tasks/${task.id}`}><b className={task.status === 'completed' ? 'task-done' : ''}>{task.title}</b></Link><small>{task.lead_id ? <Link href={`/leads/${task.lead_id}`} className="task-lead-link">{task.lead_name || t('lead')}</Link> : t('noLinkedLead')} · {task.due_at ? date(task.due_at) : t('noDueDate')}</small></div>
          <span className={`priority ${task.priority}`}>{t(task.priority as 'low' | 'medium' | 'high')}</span>
          <select className="inline-select task-status-select" aria-label={t('status')} value={task.status} onChange={e => void request(`tasks/${task.id}`, {method:'PATCH', body:JSON.stringify({status:e.target.value})}).then(refresh).catch(err => setError(err instanceof Error ? err.message : t('updateFailed')))}><option value="pending">{t('pending')}</option><option value="in_progress">{t('inProgress')}</option><option value="completed">{t('completed')}</option><option value="cancelled">{t('cancelled')}</option></select>
          <div className="row-actions"><Link className="edit-icon task-view-link" href={`/tasks/${task.id}`} title={t('viewDetails')}><ArrowUpRight size={14} /></Link><button className="edit-icon" onClick={() => beginEdit('task', task)} title={t('edit')}><Save size={14} /></button><button className="danger-icon" onClick={() => void deleteRecord('tasks', task.id)} title={t('delete')}><Trash2 size={14} /></button></div>
        </div>)}{tasks.length === 0 && <div className="empty-state">{t('noRecords')}</div>}</div></section>}

      {section === 'activities' && <section className="panel module-panel"><div className="module-toolbar"><h2>{t('activities')}</h2><span className="period-pill">{activities.length}</span></div><div className="activity-list">{activities.map(activity => <div className="activity-item" key={activity.id}><span className="activity-marker"><Clock3 size={15} /></span><div><b>{activity.lead_name}</b><small>{t(activity.activity_type === 'email' ? 'emailActivity' : activity.activity_type === 'call' ? 'call' : activity.activity_type === 'meeting' ? 'meeting' : activity.activity_type === 'message' ? 'messageActivity' : activity.activity_type === 'system' ? 'system' : 'note')} · {date(activity.created_at)}</small><p>{activity.description}</p></div><Link href={`/leads/${activity.lead_id}`} className="subtle-link">{t('lead')} <ArrowUpRight size={13} /></Link></div>)}{activities.length === 0 && <div className="empty-state">{t('noActivities')}</div>}</div></section>}

      {showForm && <div className="modal-backdrop" onClick={() => setShowForm(false)}><form className="lead-modal" onSubmit={submitForm} onClick={e => e.stopPropagation()}>
        <div className="modal-title"><div><div className="eyebrow">NORTHSTAR CRM</div><h2>{editTarget ? t('edit') : section === 'leads' ? t('newLead') : section === 'tasks' ? t('createTask') : crmTab === 'companies' ? t('companiesTab') : t('contactsTab')}</h2></div><button type="button" className="icon-button" onClick={() => setShowForm(false)}>×</button></div>
        {section === 'leads' && <><label>{t('fullName')} *<input required minLength={2} value={form.full_name || ''} onChange={e => setForm({ ...form, full_name: e.target.value })} /></label><label>{t('email')}<input type="email" value={form.email || ''} onChange={e => setForm({ ...form, email: e.target.value })} /></label><label>{t('phone')}<input value={form.phone || ''} onChange={e => setForm({ ...form, phone: e.target.value })} /></label><label>{t('company')}<input value={form.company || ''} onChange={e => setForm({ ...form, company: e.target.value })} /></label><label>{t('linkedCompany')}<select value={form.company_id || ''} onChange={e => setForm({ ...form, company_id: e.target.value })}><option value="">{t('none')}</option>{companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>{t('source')}<select value={form.source || 'manual'} onChange={e => setForm({ ...form, source: e.target.value })}><option value="manual">{t('manual')}</option><option value="website">{t('website')}</option><option value="telegram">{t('telegram')}</option><option value="api">{t('api')}</option></select></label><label>{t('message')}<textarea rows={3} value={form.message || ''} onChange={e => setForm({ ...form, message: e.target.value })} /></label></>}
        {section === 'tasks' && <><label>{t('taskTitle')} *<input required minLength={2} value={form.title || ''} onChange={e => setForm({ ...form, title: e.target.value })} /></label><label>{t('linkedLead')}<select value={form.lead_id || ''} onChange={e => setForm({ ...form, lead_id: e.target.value })}><option value="">{t('none')}</option>{leads.map(l => <option key={l.id} value={l.id}>{l.full_name}</option>)}</select></label><label>{t('taskDescription')}<textarea rows={3} value={form.description || ''} onChange={e => setForm({ ...form, description: e.target.value })} /></label><label>{t('dueAt')}<input type="datetime-local" value={form.due_at || ''} onChange={e => setForm({ ...form, due_at: e.target.value })} /></label><label>{t('priority')}<select value={form.priority || 'medium'} onChange={e => setForm({ ...form, priority: e.target.value })}><option value="low">{t('low')}</option><option value="medium">{t('medium')}</option><option value="high">{t('high')}</option></select></label><label>{t('assignedTo')}<input value={form.assigned_to || ''} onChange={e => setForm({ ...form, assigned_to: e.target.value })} /></label></>}
        {section === 'crm' && crmTab === 'companies' && <><label>{t('companyName')} *<input required minLength={2} value={form.name || ''} onChange={e => setForm({ ...form, name: e.target.value })} /></label><label>{t('industry')}<input value={form.industry || ''} onChange={e => setForm({ ...form, industry: e.target.value })} /></label><label>{t('websiteUrl')}<input value={form.website || ''} onChange={e => setForm({ ...form, website: e.target.value })} /></label><label>{t('email')}<input type="email" value={form.email || ''} onChange={e => setForm({ ...form, email: e.target.value })} /></label><label>{t('phone')}<input value={form.phone || ''} onChange={e => setForm({ ...form, phone: e.target.value })} /></label></>}
        {section === 'crm' && crmTab === 'contacts' && <><label>{t('fullName')} *<input required minLength={2} value={form.full_name || ''} onChange={e => setForm({ ...form, full_name: e.target.value })} /></label><label>{t('jobTitle')}<input value={form.job_title || ''} onChange={e => setForm({ ...form, job_title: e.target.value })} /></label><label>{t('linkedCompany')}<select value={form.company_id || ''} onChange={e => setForm({ ...form, company_id: e.target.value })}><option value="">{t('none')}</option>{companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>{t('email')}<input type="email" value={form.email || ''} onChange={e => setForm({ ...form, email: e.target.value })} /></label><label>{t('phone')}<input value={form.phone || ''} onChange={e => setForm({ ...form, phone: e.target.value })} /></label></>}
        <div className="modal-actions"><button type="button" className="button-ghost" onClick={() => setShowForm(false)}>{t('cancel')}</button><button className="button-primary" disabled={busy}>{busy ? t('saving') : t('save')}</button></div>
      </form></div>}
    </CRMLayout>
  );
}
