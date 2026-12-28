import type { Metadata } from 'next';
import './globals.css';
import { LanguageProvider } from '../i18n/LanguageProvider';

export const metadata: Metadata = {
  title: 'Northstar CRM',
  description: 'AI-powered sales and business automation workspace',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <body><LanguageProvider>{children}</LanguageProvider></body>
    </html>
  );
}
