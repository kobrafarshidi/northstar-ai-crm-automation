# راهنمای نصب و اجرای Northstar CRM

این نسخه، CRM محلی پروژه **AI CRM & Autonomous Sales Agent** را برای شروع اتصال n8n آماده می‌کند.

## امکانات پیاده‌سازی‌شده

- سرنخ‌ها: ثبت، جستجو، فیلتر وضعیت، مشاهده جزئیات، ویرایش، تغییر مرحله، بایگانی نرم و ثبت فعالیت.
- شرکت‌ها: ثبت، مشاهده، ویرایش و بایگانی نرم.
- اشخاص تماس: ثبت، مشاهده، ویرایش و بایگانی نرم.
- قیف فروش با هفت مرحله: New، Contacted، Qualified، Proposal، Negotiation، Won و Lost.
- وظایف و پیگیری‌ها: ثبت، ویرایش، تعیین سررسید، اولویت، مسئول، تکمیل/بازگشایی و بایگانی.
- تاریخچه فعالیت‌ها: یادداشت، تماس، ایمیل، جلسه، پیام و رویداد سیستمی.
- Audit Log و صف رویدادهای Outbox برای اتصال قابل اتکای n8n.
- رابط انگلیسی/فارسی و پشتیبانی RTL/LTR حفظ شده است.

## فایل‌ها را کجا کپی کنم؟

1. از پوشه فعلی پروژه یک نسخه پشتیبان بگیر.
2. این ZIP را Extract کن.
3. محتویات ZIP را در ریشه پروژه موجود کپی کن:

   `F:\projects\AI-CRM-Sales-Agent\ai-crm-local`

4. اجازه بده فایل‌های هم‌نام جایگزین شوند.
5. فایل واقعی ریشه `.env` و فایل `frontend/.env.local` را نگه دار؛ این دو فایل عمداً داخل بسته نیستند.
6. اگر فایل `.env` ریشه را نداری، از `.env.example` کپی بگیر و مقادیر لازم را پر کن.

## کنترل متغیرهای محیطی

در ریشه `.env` باید این مقادیر وجود داشته باشند:

- `POSTGRES_DB`
- `POSTGRES_USER`
- `POSTGRES_PASSWORD`
- `API_KEY`
- `N8N_SHARED_SECRET` (برای اتصال امن n8n در مرحله بعد)

در `frontend/.env.local` باید وجود داشته باشد:

```dotenv
CRM_API_URL=http://localhost:8000
CRM_API_KEY=همان_مقدار_API_KEY_در_فایل_ریشه
```

کلیدها را در چت یا در کد Frontend قرار نده.

## اجرای پروژه

PowerShell اول، از ریشه پروژه:

```powershell
cd F:\projects\AI-CRM-Sales-Agent\ai-crm-local
docker compose up --build -d
docker compose ps
Invoke-RestMethod http://localhost:8000/health
```

PowerShell دوم:

```powershell
cd F:\projects\AI-CRM-Sales-Agent\ai-crm-local\frontend
npm run build
npm run dev
```

سایت: `http://localhost:3000`
مستندات API: `http://localhost:8000/docs`

## نکته مهم درباره دیتابیس

Backend هنگام راه‌اندازی، تغییرات دیتابیس را به‌صورت idempotent اعمال می‌کند؛ بنابراین Volume فعلی PostgreSQL حفظ می‌شود. از دستور `docker compose down -v` استفاده نکن، چون Volume و داده‌های دیتابیس را حذف می‌کند.

## محدوده امنیت و امکانات

احراز هویت این MVP در سطح API Key برای ارتباط سرویس‌به‌سرویس است و برای n8n مناسب است. ورود کاربران انسانی، نقش‌ها و مجوزهای تفصیلی، multi-tenancy و rate limiting تولیدی هنوز در برنامه توسعه بعدی هستند. Agentها، ارسال واقعی پیام، کمپین و Workflowها عمداً تا مرحله n8n به‌صورت Coming Soon باقی می‌مانند.

### تعویض رمز دیتابیس PostgreSQL در Volume فعلی

چون آرشیو قبلی شامل رمز دیتابیس بود، قبل از قراردادن API پشت Tunnel رمز DB را هم عوض کن. نام فعلی دیتابیس و کاربر در آرشیو `aicrm` بوده است. ابتدا یک رمز جدید URL-safe بساز و در حالی که کانتینر DB هنوز با رمز فعلی فعال است، این دستور را اجرا کن (به‌جای `NEW_DB_PASSWORD` رمز جدید خودت را قرار بده):

```powershell
docker compose exec db psql -U aicrm -d aicrm -c "ALTER USER aicrm WITH PASSWORD 'NEW_DB_PASSWORD';"
```

سپس همان رمز جدید را در `POSTGRES_PASSWORD` فایل ریشه `.env` ذخیره کن و Backend را با `docker compose up --build -d` دوباره بساز. این تغییر، Volume و اطلاعات PostgreSQL را حذف نمی‌کند. پورت دیتابیس نیز در Compose جدید فقط روی `127.0.0.1` در دسترس است.
