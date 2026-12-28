'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { translations, type Language } from './translations';

type Key = keyof typeof translations.en;
type ContextValue = {
  language: Language;
  direction: 'ltr' | 'rtl';
  setLanguage: (language: Language) => void;
  t: (key: Key) => string;
};

const LanguageContext = createContext<ContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>('en');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('crm-language');
    if (saved === 'fa' || saved === 'en') setLanguageState(saved);
    setReady(true);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'fa' ? 'rtl' : 'ltr';
    document.documentElement.dataset.language = language;
  }, [language]);

  function setLanguage(next: Language) {
    localStorage.setItem('crm-language', next);
    setLanguageState(next);
  }

  const value: ContextValue = {
    language,
    direction: language === 'fa' ? 'rtl' : 'ltr',
    setLanguage,
    t: (key) => translations[language][key] ?? translations.en[key],
  };

  if (!ready) return <div className="boot-screen">NORTHSTAR CRM</div>;
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used inside LanguageProvider');
  return context;
}
