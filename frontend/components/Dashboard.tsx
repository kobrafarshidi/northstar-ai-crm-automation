'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Activity, ArrowUpRight, Bot, BriefcaseBusiness, CheckCircle2, Clock3, Mail, MessageCircle, Plus, RefreshCw, Sparkles, Users, Workflow } from 'lucide-react';
import CRMLayout from './CRMLayout';
import { useLanguage } from '../i18n/LanguageProvider';

type Lead = { id: number; full_name: string; email?: string | null; source: string; status: string; priority: string; lead_score?: number | null; created_at: string };
type Task = { id: number; title: string; lead_name?: string | null; due_at?: string | null; priority: string; status: string };
type Stats = { total: number; new: number; high_priority: number; won: number; lost: number; open_deals: number; conversion_rate: number };

export default function Dashboard() {
  const { t, language } = useLanguage();
  const [leads,setLeads]=useState<Lead[]>([]); const [tasks,setTasks]=useState<Task[]>([]);
  const [stats,setStats]=useState<Stats>({total:0,new:0,high_priority:0,won:0,lost:0,open_deals:0,conversion_rate:0});
  const [error,setError]=useState(''); const [busy,setBusy]=useState(false);
  const fa=language==='fa';
  const date=(v?:string|null)=>v?new Date(v).toLocaleString(fa?'fa-IR':'en-US'):'—';
  const load=useCallback(async()=>{
    setError(''); setBusy(true);
    try {
      const [l,s,ts]=await Promise.all([fetch('/api/backend/leads?limit=8',{cache:'no-store'}),fetch('/api/backend/dashboard',{cache:'no-store'}),fetch('/api/backend/tasks?status=pending',{cache:'no-store'})]);
      if(!l.ok||!s.ok||!ts.ok) throw new Error(t('apiError'));
      setLeads(await l.json()); setStats(await s.json()); setTasks((await ts.json()).slice(0,6));
    } catch(e){setError(e instanceof Error?e.message:t('apiError'));}
    finally{setBusy(false);}
  },[t]);
  useEffect(()=>{void load();},[load]);
  return <CRMLayout>
    <section className="welcome-row"><div><div className="eyebrow"><Sparkles size={14}/> NORTHSTAR INTELLIGENCE</div><h1>{t('salesCommand')}</h1><p>{t('subtitle')}</p></div><div className="module-actions"><button className="icon-button" onClick={()=>void load()} title={t('refresh')} disabled={busy}><RefreshCw size={15}/></button><Link href="/leads" className="button-primary"><Plus size={16}/>{t('addLead')}</Link></div></section>
    {error&&<div className="error-banner">{error}</div>}
    <section className="metric-grid">
      <Metric title={t('totalLeads')} value={stats.total} icon={<Users/>} tone="purple" />
      <Metric title={t('openDeals')} value={stats.open_deals} icon={<BriefcaseBusiness/>} tone="blue" />
      <Metric title={t('wonDeals')} value={stats.won} icon={<CheckCircle2/>} tone="green" />
      <Metric title={fa?'اولویت بالا':'High priority'} value={stats.high_priority} icon={<Activity/>} tone="orange" />
    </section>
    <section className="dashboard-grid">
      <div className="panel workflow-panel">
        <div className="panel-heading"><div><div className="eyebrow"><Bot size={14}/> AI AUTOMATION</div><h2>{t('aiEngine')}</h2><p>{fa?'وضعیت واقعی پردازش سرنخ‌ها و گردش‌کارهای اتوماسیون':'Lead processing and automation entry points'}</p></div><Link href="/workflows" className="subtle-link">{fa?'مشاهده':'View'} <ArrowUpRight size={13}/></Link></div>
        <div className="trigger-row"><Trigger icon={<Users/>} title="Website" subtitle={fa?'فرم درخواست':'Customer form'}/><Trigger icon={<MessageCircle size={18}/>} title="Telegram" subtitle="n8n intake"/><Trigger icon={<Mail size={18}/>} title="Gmail" subtitle="n8n intake"/></div>
        <div className="flow-connector"><span/><span/><span/></div><div className="brain-node"><div className="brain-glow"><Bot size={42}/></div><b>AI ENGINE</b><small>Lead qualification</small></div>
        <div className="decision-label"><span>{t('leadScore')}</span><b>{fa?'تحلیل و امتیازدهی سرنخ':'Analyze and score leads'}</b><div><i>{fa?'ثبت':'Save'}</i><i>{fa?'بازبینی':'Review'}</i></div></div>
        <div className="branch-grid"><div className="branch-card success"><CheckCircle2/><b>{fa?'ذخیره در CRM':'Save to CRM'}</b><small>Supabase / PostgreSQL</small></div><div className="branch-card success"><Workflow/><b>{fa?'پردازش n8n':'n8n workflows'}</b><small>Workflow 01–06</small></div></div>
        <div className="workflow-footer"><CheckCircle2 size={16}/> {fa?'داده‌ها از دیتابیس واقعی خوانده می‌شوند':'Live CRM data · no sample records'}</div>
      </div>
      <div className="right-stack">
        <div className="panel task-panel"><div className="panel-heading compact"><div><div className="eyebrow">{t('taskAutomation')}</div><h2>{fa?'وظایف در انتظار':'Pending tasks'}</h2></div><Link href="/tasks" className="icon-button"><ArrowUpRight/></Link></div>
          {tasks.length?tasks.map(task=><Link className="task-row" href={`/tasks/${task.id}`} key={task.id}><span className="task-check"><Clock3 size={15}/></span><div><b>{task.title}</b><small>{task.lead_name||t('tasks')} · {date(task.due_at)}</small></div><em className={`priority ${task.priority}`}>{task.priority}</em></Link>):<div className="empty-state">{fa?'وظیفه در انتظاری وجود ندارد.':'No pending tasks.'}</div>}
          <Link href="/tasks" className="coming-button"><Plus size={14}/>{fa?'مدیریت وظایف':'Manage tasks'}</Link>
        </div>
        <div className="panel task-panel"><div className="panel-heading compact"><div><div className="eyebrow">{fa?'آخرین ورودی‌ها':'LATEST INTAKE'}</div><h2>{fa?'سرنخ‌های اخیر':'Recent leads'}</h2></div><Link href="/leads" className="subtle-link">{t('viewAll')} <ArrowUpRight size={13}/></Link></div>
          {leads.map(lead=><Link href={`/leads/${lead.id}`} className="task-row" key={lead.id}><span className="task-check"><Users size={15}/></span><div><b>{lead.full_name}</b><small>{lead.source} · {date(lead.created_at)}</small></div><span className={`status-pill ${lead.status}`}>{lead.status}</span></Link>)}
          {!leads.length&&<div className="empty-state">{t('noLeads')}</div>}
        </div>
      </div>
    </section>
  </CRMLayout>;
}
function Metric({title,value,icon,tone}:{title:string;value:number;icon:React.ReactNode;tone:string}){return <div className="metric-card"><div className={`metric-icon ${tone}`}>{icon}</div><div className="metric-title">{title}</div><strong>{Number(value||0).toLocaleString()}</strong><div className="metric-change">Live database</div></div>}
function Trigger({icon,title,subtitle}:{icon:React.ReactNode;title:string;subtitle:string}){return <div className="trigger-card"><span>{icon}</span><b>{title}</b><small>{subtitle}</small></div>}

