'use client';

import { useCallback, useEffect, useState } from 'react';
import { Activity, Bot, CheckCircle2, CircleAlert, Clock3, Link2, Plus, RefreshCw, Settings2, Workflow, XCircle } from 'lucide-react';
import CRMLayout from './CRMLayout';
import { useLanguage } from '../i18n/LanguageProvider';

type Section = 'workflows' | 'agents' | 'campaigns' | 'analytics' | 'integrations' | 'settings';
type Row = Record<string, any>;

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/backend/${path}`, { ...init, cache: 'no-store', headers: { ...(init?.headers || {}), ...(init?.body ? { 'Content-Type': 'application/json' } : {}) } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || `Request failed (${response.status})`);
  return data as T;
}

const labels: Record<Section, { en: string; fa: string; description: string }> = {
  workflows: { en: 'Automation workflows', fa: 'گردش‌کارهای خودکار', description: 'Live workflow inventory and connection diagnostics.' },
  agents: { en: 'AI agents', fa: 'عامل‌های هوش مصنوعی', description: 'Review the AI capabilities and their runtime dependencies.' },
  campaigns: { en: 'Campaigns', fa: 'کمپین‌ها', description: 'Create and manage campaign records in the CRM database.' },
  analytics: { en: 'Analytics', fa: 'تحلیل و گزارش‌ها', description: 'Metrics calculated from the CRM database.' },
  integrations: { en: 'Integrations', fa: 'اتصال‌ها', description: 'Check the database, n8n and customer communication channels.' },
  settings: { en: 'Workspace settings', fa: 'تنظیمات فضای کاری', description: 'Safe configuration diagnostics. Secret values are never displayed.' },
};

export default function OperationalSection({ section }: { section: Section }) {
  const { language } = useLanguage();
  const fa = language === 'fa';
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', channel: 'email', description: '', status: 'draft' });
  const title = fa ? labels[section].fa : labels[section].en;

  const refresh = useCallback(async () => {
    setError('');
    try { setData(await api(section)); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not load data'); }
  }, [section]);
  useEffect(() => { void refresh(); }, [refresh]);

  async function createCampaign(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try { await api('campaigns', { method: 'POST', body: JSON.stringify(form) }); setShowForm(false); setForm({ name: '', channel: 'email', description: '', status: 'draft' }); await refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not create campaign'); }
    finally { setBusy(false); }
  }
  async function updateCampaign(id: number, status: string) {
    try { await api(`campaigns/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) }); await refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not update campaign'); }
  }
  async function deleteCampaign(id: number) {
    if (!window.confirm(fa ? 'کمپین حذف شود؟' : 'Delete this campaign?')) return;
    try { await api(`campaigns/${id}`, { method: 'DELETE' }); await refresh(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not delete campaign'); }
  }

  return <CRMLayout>
    <div className="module-header">
      <div><div className="eyebrow">NORTHSTAR WORKSPACE / OPERATIONS</div><h1>{title}</h1><p>{fa ? labels[section].description : labels[section].description}</p></div>
      <div className="module-actions"><button className="icon-button" onClick={() => void refresh()} title={fa ? 'به‌روزرسانی' : 'Refresh'}><RefreshCw size={16}/></button>{section === 'campaigns' && <button className="button-primary" onClick={() => setShowForm(true)}><Plus size={15}/>{fa ? 'کمپین جدید' : 'New campaign'}</button>}</div>
    </div>
    {error && <div className="error-banner">{error}</div>}
    {!data && !error && <div className="panel empty-state">{fa ? 'در حال دریافت اطلاعات…' : 'Loading live data…'}</div>}

    {section === 'workflows' && data && <>
      <div className="ops-summary"><div className="panel ops-summary-card"><Workflow/><b>{data.workflows?.length || 0}</b><span>{fa ? 'گردش‌کار شناخته‌شده' : 'Known workflows'}</span></div><div className="panel ops-summary-card"><Activity/><b>{data.connected ? (fa ? 'متصل' : 'Connected') : (fa ? 'تأییدنشده' : 'Not verified')}</b><span>{fa ? 'وضعیت API n8n' : 'n8n API status'}</span></div></div>
      {data.detail && <div className="notice-banner">{data.detail}</div>}
      <div className="panel module-panel"><div className="ops-list">{(data.workflows || []).map((item: Row) => <div className="ops-row" key={item.key}><span className="ops-icon"><Workflow size={17}/></span><div className="ops-row-main"><b>{item.key} · {item.name}</b><small>{item.purpose}</small></div><Status value={item.status} fa={fa}/></div>)}</div></div>
    </>}

    {section === 'agents' && data && <div className="ops-card-grid">{(data.agents || []).map((item: Row) => <div className="panel ops-card" key={item.name}><span className="ops-icon"><Bot size={19}/></span><h2>{item.name}</h2><p>{item.purpose}</p><small>{fa ? 'وابستگی' : 'Dependency'}: {item.dependency}</small><Status value={item.status} fa={fa}/></div>)}</div>}

    {section === 'integrations' && data && <div className="ops-card-grid">{Object.entries(data).map(([key, value]) => { const item = value as Row; return <div className="panel ops-card" key={key}><span className="ops-icon"><Link2 size={18}/></span><h2>{key === 'n8n' ? 'n8n' : key === 'database' ? (item.name || 'Database') : key === 'website' ? (fa ? 'فرم وب‌سایت' : 'Website') : key === 'telegram' ? 'Telegram' : 'Gmail'}</h2><Status value={item.status} fa={fa}/><p>{item.detail || (key === 'n8n' ? `${fa ? 'Webhook' : 'Webhook'}: ${item.webhook_configured ? '✓' : '—'} · Secret: ${item.shared_secret_configured ? '✓' : '—'} · API: ${item.api_configured ? '✓' : '—'}` : '')}</p></div>; })}</div>}

    {section === 'settings' && data && <div className="panel module-panel"><div className="ops-list">{Object.entries(data).filter(([key]) => key !== 'note').map(([key, value]) => <div className="ops-row" key={key}><span className="ops-icon"><Settings2 size={17}/></span><div className="ops-row-main"><b>{key.replaceAll('_', ' ')}</b><small>{typeof value === 'boolean' ? (value ? (fa ? 'تنظیم شده' : 'Configured') : (fa ? 'تنظیم نشده' : 'Not configured')) : String(value)}</small></div><Status value={typeof value === 'boolean' ? (value ? 'configured' : 'needs_configuration') : 'info'} fa={fa}/></div>)}</div><p className="ops-footnote">{data.note}</p></div>}

    {section === 'analytics' && data && <>
      <div className="metric-grid"><Metric label={fa ? 'کل سرنخ‌ها' : 'Total leads'} value={data.summary.total_leads}/><Metric label={fa ? 'فرصت‌های باز' : 'Open leads'} value={data.summary.open_leads}/><Metric label={fa ? 'معاملات موفق' : 'Won leads'} value={data.summary.won_leads}/><Metric label={fa ? 'اولویت بالا' : 'High priority'} value={data.summary.high_priority}/></div>
      <div className="analytics-grid"><ChartPanel title={fa ? 'سرنخ‌ها بر اساس وضعیت' : 'Leads by status'} rows={data.by_status} fa={fa}/><ChartPanel title={fa ? 'سرنخ‌ها بر اساس کانال' : 'Leads by source'} rows={data.by_source} fa={fa}/><ChartPanel title={fa ? 'وضعیت وظایف' : 'Task status'} rows={data.tasks} fa={fa}/><ChartPanel title={fa ? 'سرنخ‌های ۱۴ روز اخیر' : 'Leads · last 14 days'} rows={data.daily_leads} fa={fa}/></div>
    </>}

    {section === 'campaigns' && data && <div className="panel module-panel"><div className="module-toolbar"><h2>{fa ? 'کمپین‌های ثبت‌شده' : 'Saved campaigns'} ({data.length})</h2></div><div className="data-table-wrap"><table className="data-table"><thead><tr><th>{fa ? 'نام' : 'Name'}</th><th>{fa ? 'کانال' : 'Channel'}</th><th>{fa ? 'وضعیت' : 'Status'}</th><th>{fa ? 'توضیحات' : 'Description'}</th><th>{fa ? 'عملیات' : 'Actions'}</th></tr></thead><tbody>{data.map((c: Row) => <tr key={c.id}><td>{c.name}</td><td>{c.channel}</td><td><select className="inline-select" value={c.status} onChange={e => void updateCampaign(c.id,e.target.value)}><option value="draft">draft</option><option value="scheduled">scheduled</option><option value="active">active</option><option value="paused">paused</option><option value="completed">completed</option></select></td><td>{c.description || '—'}</td><td><button className="danger-icon" onClick={() => void deleteCampaign(c.id)}>×</button></td></tr>)}{data.length===0 && <tr><td colSpan={5} className="empty-state">{fa ? 'هنوز کمپینی ثبت نشده است.' : 'No campaigns have been created yet.'}</td></tr>}</tbody></table></div></div>}

    {showForm && <div className="modal-backdrop" onClick={() => setShowForm(false)}><form className="lead-modal" onSubmit={createCampaign} onClick={e=>e.stopPropagation()}><div className="modal-title"><h2>{fa ? 'ایجاد کمپین' : 'Create campaign'}</h2><button type="button" className="icon-button" onClick={() => setShowForm(false)}><XCircle size={16}/></button></div><label>{fa ? 'نام کمپین' : 'Campaign name'}<input required minLength={2} value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label><label>{fa ? 'کانال' : 'Channel'}<select value={form.channel} onChange={e=>setForm({...form,channel:e.target.value})}><option value="email">Email</option><option value="telegram">Telegram</option><option value="website">Website</option></select></label><label>{fa ? 'وضعیت' : 'Status'}<select value={form.status} onChange={e=>setForm({...form,status:e.target.value})}><option value="draft">Draft</option><option value="scheduled">Scheduled</option><option value="active">Active</option><option value="paused">Paused</option></select></label><label>{fa ? 'توضیحات' : 'Description'}<textarea rows={3} value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label><div className="modal-actions"><button type="button" className="button-ghost" onClick={()=>setShowForm(false)}>{fa?'لغو':'Cancel'}</button><button className="button-primary" disabled={busy}>{busy?(fa?'در حال ذخیره…':'Saving…'):(fa?'ذخیره':'Save')}</button></div></form></div>}
  </CRMLayout>;
}

function Status({ value, fa }: { value: string; fa: boolean }) {
  const good = ['active','connected','configured','available','sent'].includes(value);
  const bad = ['needs_configuration','inactive','not_found','error'].includes(value);
  const label = value === 'not_verified' ? (fa ? 'تأییدنشده' : 'Not verified') : value === 'managed_in_n8n' ? (fa ? 'مدیریت در n8n' : 'Managed in n8n') : value === 'workflow_dependent' ? (fa ? 'وابسته به Workflow' : 'Workflow dependent') : value === 'needs_configuration' ? (fa ? 'نیازمند تنظیم' : 'Needs setup') : value.replaceAll('_',' ');
  return <span className={`ops-status ${good?'good':bad?'bad':''}`}>{good?<CheckCircle2 size={13}/>:bad?<XCircle size={13}/>:<CircleAlert size={13}/>} {label}</span>;
}
function Metric({ label, value }: { label: string; value: number }) { return <div className="metric-card"><div className="metric-title">{label}</div><strong>{Number(value||0).toLocaleString()}</strong><div className="metric-change">{`Live database`}</div></div>; }
function ChartPanel({ title, rows, fa }: { title: string; rows: Row[]; fa: boolean }) {
  const max = Math.max(1,...rows.map(x=>Number(x.value||0)));
  return <div className="panel chart-panel"><h2>{title}</h2>{rows.length===0?<div className="empty-state">{fa?'داده‌ای وجود ندارد':'No data yet'}</div>:<div className="bar-list">{rows.map((r,i)=><div className="bar-row" key={`${r.label}-${i}`}><span>{r.label}</span><div className="bar-track"><i style={{width:`${Math.max(2,Number(r.value||0)/max*100)}%`}}/></div><b>{r.value}</b></div>)}</div>}</div>;
}
