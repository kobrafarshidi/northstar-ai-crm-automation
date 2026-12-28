# Northstar CRM | AI-Powered Sales Workspace

**A bilingual CRM foundation for lead management, sales operations, and AI-assisted workflows.**

Northstar CRM is a locally runnable CRM project built with a Next.js frontend, a FastAPI backend, and PostgreSQL. It is designed to provide a central place to manage leads and sales activities, with n8n and AI-provider integrations developed as separate automation layers.

## Current capabilities

The project currently includes:

- Dashboard
- Lead management and lead detail pages
- Companies and contacts
- Sales pipeline
- Tasks and activity history
- Backend health endpoint
- CRM API endpoints for core records
- Outbox and event-integration endpoints intended for automation
- English and Persian (RTL) interface support

> **Project status:** This repository describes the current CRM foundation. AI agents, human-approval flows, notifications, campaigns, and production n8n automation should only be considered available when their implementation and end-to-end tests have been completed. Do not assume that every visible navigation item represents a fully implemented feature.

## Technology stack

- **Frontend:** Next.js, React, TypeScript
- **Backend:** Python, FastAPI
- **Database:** PostgreSQL
- **Local environment:** Docker Compose
- **Automation:** n8n Cloud (integration work in progress)
- **AI provider:** OpenRouter (planned/current integration depends on the configured workflow)

## Repository structure

```text
ai-crm-local/
├── backend/          # FastAPI application
├── frontend/         # Next.js application
├── docker-compose.yml
├── .env.example      # Safe environment-variable template (create if not present)
├── .gitignore
└── README.md
```

The exact structure may vary slightly by project version.

## Run locally

### 1. Prerequisites

Install:

- Git
- Docker Desktop
- Node.js and npm
- Python (only if running the backend outside Docker)

### 2. Configure environment variables

Create a local `.env` file in the project root and a `frontend/.env.local` file if the project requires it.

Use the variable names expected by the project's configuration and fill in your own values locally. **Never commit real API keys, passwords, tokens, or `.env` files to GitHub.**

Typical secret values may include:

- PostgreSQL password
- Backend API key
- OpenRouter API key
- Telegram or other integration tokens, if enabled

Do not copy example values into production. Check the backend and frontend configuration for the exact required variable names.

### 3. Start the backend and database

From the project root:

```bash
docker compose up -d --build
docker compose ps
```

Check the backend health endpoint:

```bash
curl http://localhost:8000/health
```

The expected response should indicate that the service is healthy and the database is connected.

### 4. Start the frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open:

```text
http://localhost:3000
```

Keep the frontend terminal running while using the local application.

## n8n and AI integration

The intended architecture keeps the CRM as the system of record. n8n is an external automation/orchestration layer that communicates with the CRM API. AI analysis is performed through a configured provider such as OpenRouter.

Before enabling production workflows:

1. Deploy the backend to a stable HTTPS host that n8n Cloud can reach.
2. Use a managed PostgreSQL database or another persistent production database.
3. Configure credentials in n8n Credentials; do not embed secrets in workflow JSON.
4. Verify API authentication and webhook authentication.
5. Ensure outbox events are acknowledged only after the corresponding processing and CRM updates succeed.
6. Test retries, duplicate-event handling, and failure paths before enabling scheduled workflows.

A temporary Cloudflare Quick Tunnel is useful for development but is not a permanent production endpoint.

## Deployment notes

The frontend can be connected to Vercel and deployed automatically from a GitHub repository. The FastAPI backend and PostgreSQL database must also be deployed to suitable hosting services; deploying the Next.js frontend alone does not make the local backend or local database publicly available.

Configure production environment variables in the hosting provider's secure environment-variable settings. Never place secrets in source control.

## Security checklist

Before pushing this repository to GitHub:

- Confirm `.env` and `frontend/.env.local` are ignored.
- Confirm no API keys, access tokens, passwords, private certificates, or customer data are staged.
- Rotate any credentials that have previously been exposed.
- Do not publish database dumps or real customer records.
- Keep PostgreSQL private; do not expose its database port publicly.

## Language support

The interface is intended to support English and Persian, including right-to-left (RTL) presentation for Persian.

---

# نورث‌استار CRM | سامانه مدیریت ارتباط با مشتری و فروش هوشمند

**یک زیرساخت دوزبانه CRM برای مدیریت سرنخ‌های فروش، فعالیت‌های فروش و گردش‌کارهای مبتنی بر هوش مصنوعی.**

Northstar CRM پروژه‌ای است که به‌صورت محلی با فرانت‌اند Next.js، بک‌اند FastAPI و پایگاه داده PostgreSQL اجرا می‌شود. هدف آن فراهم‌کردن یک محیط مرکزی برای مدیریت سرنخ‌ها و فعالیت‌های فروش است. n8n و سرویس‌های هوش مصنوعی به‌عنوان لایه‌های جداگانه اتوماسیون و پردازش به آن متصل می‌شوند.

## قابلیت‌های فعلی

- داشبورد
- مدیریت سرنخ‌های فروش و صفحه جزئیات هر سرنخ
- مدیریت شرکت‌ها و مخاطبان
- قیف فروش
- وظایف و تاریخچه فعالیت‌ها
- مسیر سلامت سرویس بک‌اند
- APIهای اصلی مدیریت اطلاعات CRM
- Outbox و APIهای رویداد برای اتصال به ابزارهای اتوماسیون
- پشتیبانی از زبان انگلیسی و فارسی (RTL)

> **وضعیت پروژه:** این مستندات زیرساخت فعلی CRM را توصیف می‌کنند. قابلیت‌هایی مانند Agentهای هوش مصنوعی، تأیید انسانی، اعلان‌ها، کمپین‌ها و اتوماسیون نهایی n8n تنها زمانی آماده محسوب می‌شوند که پیاده‌سازی و تست انتها‌به‌انتهای آن‌ها تکمیل شده باشد. وجود یک گزینه در منوی برنامه به‌تنهایی به معنی تکمیل قابلیت آن نیست.

## فناوری‌های استفاده‌شده

- **فرانت‌اند:** Next.js، React و TypeScript
- **بک‌اند:** Python و FastAPI
- **پایگاه داده:** PostgreSQL
- **اجرای محلی:** Docker Compose
- **اتوماسیون:** n8n Cloud (در حال تکمیل اتصال)
- **ارائه‌دهنده هوش مصنوعی:** OpenRouter (بسته به تنظیمات Workflow)

## ساختار مخزن

```text
ai-crm-local/
├── backend/          # برنامه FastAPI
├── frontend/         # برنامه Next.js
├── docker-compose.yml
├── .env.example      # الگوی امن متغیرهای محیطی، در صورت ایجاد
├── .gitignore
└── README.md
```

ساختار دقیق ممکن است با نسخه پروژه کمی تفاوت داشته باشد.

## اجرای محلی پروژه

### ۱. پیش‌نیازها

موارد زیر را نصب کنید:

- Git
- Docker Desktop
- Node.js و npm
- Python (فقط در صورتی که بک‌اند را خارج از Docker اجرا می‌کنید)

### ۲. تنظیم متغیرهای محیطی

در پوشه اصلی پروژه، فایل `.env` و در صورت نیاز فایل `frontend/.env.local` را ایجاد کنید.

نام متغیرها باید با تنظیمات واقعی پروژه مطابقت داشته باشد و مقادیر محرمانه را فقط در سیستم خودتان وارد کنید.

**هرگز کلیدهای API، رمزهای عبور، توکن‌ها یا فایل‌های `.env` را در GitHub منتشر نکنید.**

نمونه مقادیر محرمانه موردنیاز ممکن است شامل این موارد باشد:

- رمز عبور PostgreSQL
- کلید API بک‌اند
- کلید OpenRouter
- توکن Telegram یا سایر سرویس‌ها، در صورت فعال‌بودن

مقادیر نمونه را در محیط Production استفاده نکنید. نام دقیق متغیرهای موردنیاز را از تنظیمات بک‌اند و فرانت‌اند بررسی کنید.

### ۳. اجرای بک‌اند و پایگاه داده

از پوشه اصلی پروژه اجرا کنید:

```bash
docker compose up -d --build
docker compose ps
```

برای بررسی سلامت بک‌اند:

```bash
curl http://localhost:8000/health
```

پاسخ مورد انتظار باید نشان دهد سرویس سالم است و اتصال به پایگاه داده برقرار شده است.

### ۴. اجرای فرانت‌اند

یک ترمینال جداگانه باز کنید:

```bash
cd frontend
npm install
npm run dev
```

سپس در مرورگر باز کنید:

```text
http://localhost:3000
```

تا زمانی که از نسخه محلی استفاده می‌کنید، پنجره ترمینال فرانت‌اند باید باز بماند.

## اتصال n8n و هوش مصنوعی

در معماری پیشنهادی، CRM منبع اصلی اطلاعات (System of Record) باقی می‌ماند. n8n یک لایه مستقل برای اتوماسیون است که از طریق API با CRM ارتباط برقرار می‌کند. تحلیل هوش مصنوعی نیز از طریق ارائه‌دهنده‌ای مانند OpenRouter انجام می‌شود.

پیش از فعال‌سازی Workflowها در محیط Production:

۱. بک‌اند را روی یک میزبان پایدار با HTTPS منتشر کنید تا n8n Cloud به آن دسترسی داشته باشد.  
۲. از پایگاه داده PostgreSQL مدیریت‌شده یا یک پایگاه داده پایدار Production استفاده کنید.  
۳. Credentialها را در بخش Credentials خود n8n تنظیم کنید؛ کلیدها را داخل فایل JSON مربوط به Workflow قرار ندهید.  
۴. احراز هویت API و Webhook را بررسی کنید.  
۵. رویدادهای Outbox را فقط پس از پردازش موفق و ثبت تغییرات در CRM تأیید کنید.  
۶. مسیرهای تلاش مجدد، جلوگیری از پردازش تکراری و مدیریت خطا را پیش از فعال‌سازی اجرای زمان‌بندی‌شده آزمایش کنید.

Cloudflare Quick Tunnel برای توسعه و آزمایش موقت مناسب است، اما آدرس دائمی Production محسوب نمی‌شود.

## نکات انتشار

فرانت‌اند را می‌توان به Vercel متصل کرد و با هر بار ارسال تغییرات به GitHub، انتشار خودکار را فعال کرد. با این حال، انتشار فرانت‌اند Next.js به‌تنهایی به معنی انتشار بک‌اند محلی یا پایگاه داده محلی نیست. بک‌اند FastAPI و PostgreSQL نیز باید روی سرویس‌های میزبانی مناسب مستقر شوند.

متغیرهای محیطی Production را در بخش امن تنظیمات سرویس میزبانی وارد کنید و از قرار دادن اطلاعات محرمانه در کد منبع خودداری کنید.

## چک‌لیست امنیتی

پیش از ارسال پروژه به GitHub:

- مطمئن شوید `.env` و `frontend/.env.local` در `.gitignore` قرار دارند.
- مطمئن شوید هیچ کلید API، توکن، رمز عبور، گواهی خصوصی یا اطلاعات مشتری وارد فهرست فایل‌های آماده Commit نشده است.
- اعتبارنامه‌هایی را که قبلاً افشا شده‌اند، تعویض کنید.
- فایل پشتیبان دیتابیس یا اطلاعات واقعی مشتریان را منتشر نکنید.
- پایگاه داده PostgreSQL را خصوصی نگه دارید و پورت آن را در اینترنت عمومی نکنید.

## پشتیبانی زبانی

رابط کاربری برای پشتیبانی از زبان انگلیسی و فارسی، از جمله نمایش راست‌به‌چپ (RTL) برای زبان فارسی، طراحی شده است.
