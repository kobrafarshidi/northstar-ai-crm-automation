'use client';

import Link from 'next/link';
import { ArrowLeft, ArrowRight, Construction, Sparkles } from 'lucide-react';
import CRMLayout from './CRMLayout';
import { useLanguage } from '../i18n/LanguageProvider';

const valid = ['workflows', 'crm', 'leads', 'tasks', 'agents', 'campaigns', 'analytics', 'integrations', 'settings'] as const;

export default function ComingSoon({ section }: { section: string }) {
  const { t, language } = useLanguage();
  const key = valid.includes(section as typeof valid[number]) ? section as typeof valid[number] : 'workflows';
  return (
    <CRMLayout>
      <div className="coming-page panel">
        <div className="coming-illustration"><Construction size={42} /><Sparkles size={20} /></div>
        <div className="eyebrow">NORTHSTAR WORKSPACE</div>
        <h1>{t(key)}</h1>
        <span className="coming-tag large">{t('comingSoon')}</span>
        <p>{t('comingSoonDesc')}</p>
        <Link href="/" className="button-primary">{language === 'fa' ? <ArrowRight size={16} /> : <ArrowLeft size={16} />} {t('backDashboard')}</Link>
      </div>
    </CRMLayout>
  );
}
