
'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Clock3, Save } from 'lucide-react';
import CRMLayout from './CRMLayout';
import { useLanguage } from '../i18n/LanguageProvider';
import { translations } from '../i18n/translations';

type Task = { id:number; title:string; description?:string|null; lead_id?:number|null; lead_name?:string|null; lead_email?:string|null; lead_telegram_chat_id?:string|null; due_at?:string|null; priority:string; status:string; assigned_to?:string|null; review_decision?:string; delivery_status?:string; delivery_error?:string|null; reviewed_by?:string|null; reviewed_at?:string|null; review_channel?:string|null; review_recipient?:string|null };
type Audit = { id:number; action:string; actor:string; details:Record<string,unknown>; created_at:string };
type Data = { task:Task; history:Audit[]; lead_activities:{id:number;activity_type:string;description:string;created_at:string}[] };
async function api<T>(path:string, init?:RequestInit):Promise<T>{const r=await fetch(`/api/backend/${path}`,{...init,cache:'no-store',headers:{...(init?.headers||{}),...(init?.body?{'Content-Type':'application/json'}:{})}});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.detail||`Request failed (${r.status})`);return d as T;}
export default function TaskDetails({id}:{id:string}){
 const {t,language}=useLanguage(); const [data,setData]=useState<Data|null>(null); const [error,setError]=useState(''); const [notice,setNotice]=useState(''); const [busy,setBusy]=useState(false);
 const date=(v?:string|null)=>v?new Date(v).toLocaleString(language==='fa'?'fa-IR':'en-US'):'—';
 const load=useCallback(async()=>{try{setData(await api<Data>(`tasks/${id}`));setError('');}catch(e){setError(e instanceof Error?e.message:t('updateFailed'));}},[id,t]);
 useEffect(()=>{void load();},[load]);
 async function update(status:string){setBusy(true);setError('');setNotice('');try{await api(`tasks/${id}`,{method:'PATCH',body:JSON.stringify({status})});setNotice(t('save'));await load();}catch(e){setError(e instanceof Error?e.message:t('updateFailed'));}finally{setBusy(false);}}
 const task=data?.task;
 const statusKeys:Record<string,keyof typeof translations.en>={pending:'pending',in_progress:'inProgress',completed:'completed',cancelled:'cancelled'};
 return <CRMLayout><div className="module-header"><div><div className="eyebrow">NORTHSTAR CRM / {t('tasks')}</div><h1>{task?.title||t('taskDetails')}</h1><p>{t('taskId')} #{id}</p></div><Link href="/tasks" className="button-ghost">{language==='fa'?<ArrowRight size={15}/>:<ArrowLeft size={15}/>} {t('back')}</Link></div>
 {error&&<div className="error-banner">{error}</div>}{notice&&<div className="success-banner">{notice}</div>}
 {!task?<div className="panel empty-state">{t('taskNotFound')}</div>:<div className="task-detail-grid"><section className="panel detail-panel"><div className="panel-heading"><div><div className="eyebrow">{t('details')}</div><h2>{t('taskDetails')}</h2></div><span className={`priority ${task.priority}`}>{t(task.priority as keyof typeof translations.en)}</span></div>
 <div className="detail-fields"><div className="detail-field"><small>{t('status')}</small><b>{t(statusKeys[task.status]||'pending')}</b></div><div className="detail-field"><small>{t('dueAt')}</small><b>{date(task.due_at)}</b></div><div className="detail-field"><small>{t('assignedTo')}</small><b>{task.assigned_to||'—'}</b></div><div className="detail-field"><small>{t('reviewDecision')}</small><b>{task.review_decision||'—'}</b></div><div className="detail-field"><small>{t('deliveryStatus')}</small><b>{task.delivery_status||'—'}</b></div><div className="detail-field"><small>{t('reviewedBy')}</small><b>{task.reviewed_by||'—'}</b></div></div>
 {task.description&&<div className="detail-note"><b>{t('taskDescription')}</b><p>{task.description}</p></div>}
 {task.delivery_error&&<div className="error-banner task-delivery-error">{task.delivery_error}</div>}
 <div className="status-editor"><label>{t('status')}<select value={task.status} disabled={busy} onChange={e=>void update(e.target.value)}><option value="pending">{t('pending')}</option><option value="in_progress">{t('inProgress')}</option><option value="completed">{t('completed')}</option><option value="cancelled">{t('cancelled')}</option></select></label><button className="button-primary" disabled={busy} onClick={()=>void load()}><Save size={14}/>{t('refresh')}</button></div>
 {task.lead_id&&<p className="task-related-lead">{t('linkedLead')}: <Link href={`/leads/${task.lead_id}`} className="subtle-link">{task.lead_name||`#${task.lead_id}`}</Link> · {task.lead_email||task.lead_telegram_chat_id||'—'}</p>}
 </section><section className="panel detail-panel"><div className="panel-heading"><div><div className="eyebrow">NORTHSTAR TIMELINE</div><h2>{t('taskHistory')}</h2></div><Clock3 size={17}/></div><div className="activity-list">{(data?.history||[]).map(h=><div className="activity-item" key={h.id}><span className="activity-marker"><Clock3 size={14}/></span><div><b>{h.action.replaceAll('_',' ')}</b><small>{h.actor} · {date(h.created_at)}</small><p>{JSON.stringify(h.details)}</p></div></div>)}{(data?.history||[]).length===0&&<div className="empty-state">{t('noTaskHistory')}</div>}</div><div className="panel-heading task-lead-activity-heading"><h2>{t('leadActivity')}</h2></div><div className="activity-list">{(data?.lead_activities||[]).map(a=><div className="activity-item" key={a.id}><span className="activity-marker"><Clock3 size={14}/></span><div><b>{a.activity_type}</b><small>{date(a.created_at)}</small><p>{a.description}</p></div></div>)}</div></section></div>}</CRMLayout>;
}
