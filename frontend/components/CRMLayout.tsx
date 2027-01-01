'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity, BarChart3, Bot, BriefcaseBusiness, CheckSquare, LayoutDashboard,
  Link2, Settings, Users, Workflow, Zap, GitBranch,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageProvider';

const items = [
  { key: 'dashboard', href: '/', icon: LayoutDashboard },
  { key: 'pipeline', href: '/pipeline', icon: GitBranch },
  { key: 'crm', href: '/crm', icon: BriefcaseBusiness },
  { key: 'leads', href: '/leads', icon: Users },
  { key: 'tasks', href: '/tasks', icon: CheckSquare },
  { key: 'activities', href: '/activities', icon: Activity },
  { key: 'workflows', href: '/workflows', icon: Workflow },
  { key: 'agents', href: '/agents', icon: Bot },
  { key: 'campaigns', href: '/campaigns', icon: Zap },
  { key: 'analytics', href: '/analytics', icon: BarChart3 },
  { key: 'integrations', href: '/integrations', icon: Link2 },
  { key: 'settings', href: '/settings', icon: Settings },
] as const;

export default function CRMLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { t, language, setLanguage, direction } = useLanguage();

  return (
    <div className="app-shell" dir={direction}>
      <aside className="sidebar">
        <Link href="/" className="brand">
          <span className="brand-mark"><Zap size={21} /></span>
          <span><b>NORTHSTAR</b><small>BUSINESS AUTOMATION</small></span>
        </Link>
        <div className="profile-card">
          <div className="profile-avatar">AM</div>
          <div><b>Workspace Admin</b><small>Northstar Studio</small><span className="online"><i /> Local workspace</span></div>
        </div>
        <div className="side-caption">{t('workspace')}</div>
        <nav className="side-nav">
          {items.map(({ key, href, icon: Icon }) => {
            const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
            return <Link key={key} href={href} className={`side-link ${active ? 'active' : ''}`}>
              <Icon size={18} strokeWidth={1.8} /><span>{t(key)}</span>
            </Link>;
          })}
        </nav>
        <div className="sidebar-bottom"><div className="workspace-mini"><span className="mini-logo">N</span><span><b>Northstar Studio</b><small>Local workspace</small></span></div></div>
      </aside>
      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left"><span className="status-dot" /> <span>{t('workspace')} / {pathname === '/' ? t('dashboard') : pathname.split('/')[1]}</span></div>
          <div className="topbar-right">
            <span className="environment-pill">● {process.env.NEXT_PUBLIC_APP_ENV || "WORKSPACE"}</span>
            <div className="language-toggle" aria-label="Language">
              <button className={language === 'en' ? 'selected' : ''} onClick={() => setLanguage('en')}>EN</button>
              <button className={language === 'fa' ? 'selected' : ''} onClick={() => setLanguage('fa')}>FA</button>
            </div>
            <div className="top-avatar">NS</div>
          </div>
        </header>
        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}
