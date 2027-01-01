'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Mail, MessageCircle, Send, Zap } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageProvider';

export default function PublicRequestForm() {
  const { language } = useLanguage();
  const fa = language === 'fa';
  const telegram = process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME;
  const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', company: '', message: '' });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setNotice(''); setError('');
    try {
      const response = await fetch('/api/public/request', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify(form),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || 'Request failed');
      setNotice(fa ? 'درخواست شما ثبت شد. کارشناسان ما با شما تماس خواهند گرفت.' : 'Your request has been received. Our team will contact you.');
      setForm({ full_name: '', email: '', phone: '', company: '', message: '' });
    } catch (e) { setError(e instanceof Error ? e.message : 'Request failed'); }
    finally { setBusy(false); }
  }
  return <main className="public-request-page" dir={fa ? 'rtl' : 'ltr'}>
    <section className="public-request-card panel">
      <Link href="/" className="brand"><span className="brand-mark"><Zap size={20}/></span><span><b>NORTHSTAR</b><small>BUSINESS AUTOMATION</small></span></Link>
      <div className="eyebrow">{fa ? 'ارتباط با نورث‌استار' : 'NORTHSTAR CUSTOMER INTAKE'}</div>
      <h1>{fa ? 'درخواست مشاوره و اطلاعات' : 'How can we help?'}</h1>
      <p>{fa ? 'از طریق فرم سایت درخواست خود را ارسال کنید. همچنین می‌توانید از طریق ایمیل یا تلگرام با ما در ارتباط باشید.' : 'Send a product question or consultation request. You can also contact us by email or Telegram.'}</p>
      <div className="public-channel-row">
        {contactEmail && <a href={`mailto:${contactEmail}`}><Mail size={15}/> Email</a>}
        {telegram && <a href={`https://t.me/${telegram.replace(/^@/, '')}`} target="_blank" rel="noreferrer"><MessageCircle size={15}/> Telegram</a>}
        <span><Send size={15}/> Website form</span>
      </div>
      {notice && <div className="success-banner">{notice}</div>}{error && <div className="error-banner">{error}</div>}
      <form className="public-request-form" onSubmit={submit}>
        <label>{fa ? 'نام و نام خانوادگی *' : 'Full name *'}<input required minLength={2} value={form.full_name} onChange={e=>setForm({...form,full_name:e.target.value})}/></label>
        <label>{fa ? 'ایمیل' : 'Email'}<input type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label>
        <label>{fa ? 'شماره تماس' : 'Phone'}<input value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></label>
        <label>{fa ? 'شرکت' : 'Company'}<input value={form.company} onChange={e=>setForm({...form,company:e.target.value})}/></label>
        <label>{fa ? 'شرح درخواست *' : 'Your request *'}<textarea required minLength={4} rows={5} value={form.message} onChange={e=>setForm({...form,message:e.target.value})}/></label>
        <button className="button-primary" disabled={busy || !form.message.trim()}>{busy ? (fa ? 'در حال ارسال…' : 'Sending…') : (fa ? 'ارسال درخواست' : 'Send request')}</button>
      </form>
      <Link href="/" className="subtle-link">{fa ? <><ArrowRight size={14}/> بازگشت به CRM</> : <><ArrowLeft size={14}/> Back to CRM</>}</Link>
    </section>
  </main>;
}
