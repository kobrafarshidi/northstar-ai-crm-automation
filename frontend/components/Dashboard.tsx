'use client';

import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  CirclePlus,
  Clock3,
  Mail,
  MessageCircle,
  MoreHorizontal,
  Plus,
  Search,
  Send,
  Sparkles,
  UserRound,
  Users,
  Workflow,
  Zap
} from 'lucide-react';
import CRMLayout from './CRMLayout';
import { useLanguage } from '../i18n/LanguageProvider';

type Lead = {
  id: number; full_name: string; email?: string | null; company?: string | null;
  source: string; status: string; priority: string; lead_score: number | null; created_at: string;
};
type Stats = { total: number; new: number; high_priority: number; won: number; lost: number };

export default function Dashboard() {
  const { t, language } = useLanguage();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [stats, setStats] = useState<Stats>({ total: 0, new: 0, high_priority: 0, won: 0, lost: 0 });
  const [query, setQuery] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ full_name: '', email: '', company: '', source: 'manual', message: '' });

  async function load() {
    try {
      const [a, b] = await Promise.all([
        fetch('/api/leads' + (query ? '?q=' + encodeURIComponent(query) : '')),
        fetch('/api/dashboard'),
      ]);
      if (!a.ok || !b.ok) throw new Error(t('apiError'));
      setLeads(await a.json());
      setStats(await b.json());
      setError('');
    } catch { setError(t('apiError')); }
  }

  useEffect(() => { load(); }, []);
  useEffect(() => { const timer = setTimeout(load, 250); return () => clearTimeout(timer); }, [query]);

  async function createLead(event: React.FormEvent) {
    event.preventDefault(); setBusy(true);
    try {
      const response = await fetch('/api/leads', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form),
      });
      if (!response.ok) throw new Error(t('createError'));
      setForm({ full_name: '', email: '', company: '', source: 'manual', message: '' });
      setShow(false); await load();
    } catch (e) { setError(e instanceof Error ? e.message : t('createError')); }
    finally { setBusy(false); }
  }

  const stages = [
    ['New', stats.new, '#8b7cff'], ['Contacted', leads.filter(x => x.status === 'contacted').length, '#31c9c1'],
    ['Qualified', leads.filter(x => x.status === 'qualified').length, '#4b9dff'],
    ['Won', stats.won, '#34d399'], ['Lost', stats.lost, '#fb7185'],
  ];
  const labels = language === 'fa'
    ? ['جدید', 'در حال تماس', 'ارزیابی‌شده', 'موفق', 'ناموفق']
    : ['New', 'Contacted', 'Qualified', 'Won', 'Lost'];

  return (
    <CRMLayout>
      <section className="welcome-row">
        <div><div className="eyebrow"><Sparkles size={14} /> NORTHSTAR INTELLIGENCE</div><h1>{t('salesCommand')}</h1><p>{t('subtitle')}</p></div>
        <button className="button-primary" onClick={() => setShow(true)}><Plus size={17} /> {t('addLead')}</button>
      </section>

      {error && <div className="error-banner">{error}</div>}

      <section className="metric-grid">
        <Metric title={t('totalLeads')} value={stats.total.toLocaleString()} change="+18.5%" icon={<Users />} tone="purple" />
        <Metric title={t('openDeals')} value={(stats.total - stats.won - stats.lost).toLocaleString()} change="+12.3%" icon={<BriefcaseIcon />} tone="blue" />
        <Metric title={t('wonDeals')} value={stats.won.toLocaleString()} change="+24.7%" icon={<CheckCircle2 />} tone="green" />
        <Metric title={t('revenue')} value="—" change="Connect billing" icon={<ArrowUpRight />} tone="orange" />
      </section>

      <section className="dashboard-grid">
        <div className="panel workflow-panel">
          <div className="panel-heading"><div><div className="eyebrow"><Bot size={14} /> AI AUTOMATION</div><h2>{t('aiEngine')}</h2><p>{t('aiEngineDesc')}</p></div><span className="live-badge"><i /> {t('ready')}</span></div>
          <div className="trigger-row">
            <Trigger icon={<UserRound />} title="New Lead" subtitle="Form submitted" />
            <Trigger icon={<MessageCircle />} title="WhatsApp" subtitle="Message received" />
            <Trigger icon={<Mail />} title="Email" subtitle="Email received" />
          </div>
          <div className="flow-connector"><span /><span /><span /></div>
          <div className="brain-node"><div className="brain-glow"><Bot size={43} /></div><b>AI ENGINE</b><small>Smart decision layer</small></div>
          <div className="decision-label"><span>{t('leadScore')}</span><b>Is this a hot lead?</b><div><i>{t('yes')}</i><i>{t('no')}</i></div></div>
          <div className="branch-grid">
            <div className="branch-card success"><CheckCircle2 /><b>{t('createDeal')}</b><small>CRM pipeline</small></div>
            <div className="branch-card danger"><Mail /><b>{t('nurture')}</b><small>Automated sequence</small></div>
            <div className="branch-card success"><Users /><b>{t('assignTask')}</b><small>Sales owner</small></div>
            <div className="branch-card danger"><Clock3 /><b>{t('wait')}</b><small>{t('sendEmail')}</small></div>
          </div>
          <div className="workflow-footer"><CheckCircle2 size={17} /> {t('updateStatus')}</div>
        </div>

        <div className="right-stack">
          <div className="panel task-panel">
            <div className="panel-heading compact"><div><div className="eyebrow">{t('taskAutomation')}</div><h2>Priority tasks</h2></div><button className="icon-button" aria-label="More tasks"><MoreHorizontal /></button></div>
            <Task title="Follow up with John" time="Today, 10:00 AM" priority="High" />
            <Task title="Send proposal to Nike" time="Today, 12:30 PM" priority="Medium" />
            <Task title="Call with Sarah" time="Tomorrow, 09:00 AM" priority="High" />
            <Task title="Update deal status" time="Tomorrow, 04:00 PM" priority="Low" />
            <ComingSoonButton label="Create new task" />
          </div>
          <div className="panel communication-panel">
            <div className="panel-heading compact"><div><div className="eyebrow">{t('communicationHub')}</div><h2>Customer conversations</h2></div><span className="online-label">● Online</span></div>
            <div className="chat-person"><div className="chat-avatar">JD</div><div><b>John Doe</b><small>WhatsApp · Active now</small></div></div>
            <div className="chat-bubble incoming">Hi! I'd like to know more about your pricing.</div>
            <div className="chat-bubble outgoing">Thanks for your interest! I'll send the details shortly.</div>
            <div className="chat-input"><span>Messaging integration coming soon...</span><Send size={16} /></div>
          </div>
        </div>
      </section>

      <section className="lower-grid">
        <div className="panel lead-panel">
          <div className="panel-heading"><div><div className="eyebrow">{t('crm')}</div><h2>{t('recentLeads')}</h2></div><a className="subtle-link" href="/leads">{t('viewAll')} <ArrowUpRight size={14} /></a></div>
          <div className="lead-toolbar"><div className="search-box"><Search size={15} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder={t('search')} /></div><button className="icon-button" onClick={load} aria-label="Refresh"><ActivityIcon /></button></div>
          <div className="lead-list">
            {leads.slice(0, 5).map(lead => <div className="lead-row" key={lead.id}>
              <div className="lead-avatar">{lead.full_name.split(' ').map(x => x[0]).slice(0, 2).join('').toUpperCase()}</div>
              <div className="lead-name"><b>{lead.full_name}</b><small>{lead.company || lead.email || t('noCompany')}</small></div>
              <span className={`status-pill ${lead.status}`}>{lead.status}</span>
              <strong className="lead-score">{lead.lead_score ?? '—'}</strong>
            </div>)}
            {leads.length === 0 && <div className="empty-state">{t('noLeads')}</div>}
          </div>
        </div>

        <div className="panel performance-panel">
          <div className="panel-heading"><div><div className="eyebrow">{t('analytics')}</div><h2>{t('campaignPerformance')}</h2></div><span className="period-pill">{t('thisMonth')}</span></div>
          <div className="performance-list">
            {['Product launch', 'Re-engagement', 'Newsletter'].map((name, i) => <div className="performance-item" key={name}><div><span>{name}</span><b>{[42.6, 38.2, 51.3][i]}%</b></div><div className="progress-track"><i style={{ width: `${[42.6, 38.2, 51.3][i]}%` }} /></div></div>)}
          </div>
          <div className="chart-placeholder"><div className="chart-line"><span /><span /><span /><span /><span /><span /></div><div className="chart-labels"><small>May 1</small><small>May 15</small><small>May 31</small></div></div>
        </div>
      </section>

      <section className="panel integrations-panel">
        <div className="panel-heading"><div><div className="eyebrow">{t('integrations')}</div><h2>{t('integrationsTitle')}</h2></div><span className="coming-tag">{t('comingSoon')}</span></div>
        <div className="integration-list">
          <Integration name="WhatsApp" mark="◉" />
          <Integration name="Gmail" mark="M" />
          <Integration name="Google Sheets" mark="▦" />
          <Integration name="Slack" mark="✣" />
          <Integration name="Zapier" mark="✳" />
          <Integration name="n8n" mark="⌘" />
        </div>
      </section>

      {show && <div className="modal-backdrop" onClick={() => setShow(false)}><form className="lead-modal" onSubmit={createLead} onClick={e => e.stopPropagation()}>
        <div className="modal-title"><div><div className="eyebrow">{t('crm')}</div><h2>{t('newLead')}</h2></div><button type="button" className="icon-button" onClick={() => setShow(false)}>×</button></div>
        <label>{t('fullName')} *<input required minLength={2} value={form.full_name} onChange={e => setForm({ ...form, full_name: e.target.value })} /></label>
        <label>{t('email')}<input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label>
        <label>{t('company')}<input value={form.company} onChange={e => setForm({ ...form, company: e.target.value })} /></label>
        <label>{t('source')}<select value={form.source} onChange={e => setForm({ ...form, source: e.target.value })}><option value="manual">{t('manual')}</option><option value="website">{t('website')}</option><option value="telegram">{t('telegram')}</option><option value="api">{t('api')}</option></select></label>
        <label>{t('message')}<textarea rows={3} value={form.message} onChange={e => setForm({ ...form, message: e.target.value })} /></label>
        <div className="modal-actions"><button type="button" className="button-ghost" onClick={() => setShow(false)}>{t('cancel')}</button><button className="button-primary" disabled={busy}>{busy ? t('saving') : t('create')}</button></div>
      </form></div>}
    </CRMLayout>
  );
}

function Metric({ title, value, change, icon, tone }: { title: string; value: string; change: string; icon: React.ReactNode; tone: string }) {
  return <div className="metric-card"><div className={`metric-icon ${tone}`}>{icon}</div><div className="metric-title">{title}</div><strong>{value}</strong><small className="metric-change"><ArrowUpRight size={13} /> {change}</small></div>;
}
function Trigger({ icon, title, subtitle }: { icon: React.ReactNode; title: string; subtitle: string }) {
  return <div className="trigger-card"><span>{icon}</span><b>{title}</b><small>{subtitle}</small></div>;
}
function Task({ title, time, priority }: { title: string; time: string; priority: string }) {
  return <div className="task-row"><span className="task-check"><CheckCircle2 size={15} /></span><div><b>{title}</b><small>{time}</small></div><em className={`priority ${priority.toLowerCase()}`}>{priority}</em></div>;
}
function ComingSoonButton({ label }: { label: string }) {
  return <div className="coming-button"><Plus size={15} /> {label} · Coming soon</div>;
}
function Integration({ name, mark }: { name: string; mark: string }) {
  return <div className="integration-item"><span className="integration-mark">{mark}</span><span><b>{name}</b><small>Coming soon</small></span></div>;
}
function BriefcaseIcon() { return <Workflow />; }
function ActivityIcon() { return <Activity />; }
