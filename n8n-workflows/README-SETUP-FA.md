# راهنمای اتصال Northstar CRM به n8n Cloud

## قابلیت‌های موجود Backend
- `GET /health` برای بررسی سلامت سرویس (بدون API Key).
- `GET /api/integration/n8n-info` برای مشاهده قرارداد Integration (نیازمند `X-API-Key`).
- `GET /api/integrations/outbox?limit=20` برای خواندن رویدادهای منتظر (نیازمند `X-API-Key`).
- `POST /api/integrations/outbox/{event_id}/ack` برای تأیید پردازش (نیازمند `X-API-Key`).
- `POST /api/events` برای دریافت رویداد ورودی (نیازمند `X-API-Key` و در صورت تنظیم، `X-Webhook-Secret`).

CRM منبع اصلی اطلاعات است. PostgreSQL را عمومی نکنید.

## ۱. ایجاد HTTPS موقت برای دسترسی n8n Cloud به Backend محلی
n8n Cloud نمی‌تواند به `localhost` کامپیوتر شما دسترسی داشته باشد. فقط پورت FastAPI یعنی 8000 را با یک تونل HTTPS موقت در دسترس قرار دهید؛ پورت دیتابیس 5433 و Frontend را عمومی نکنید.

با Cloudflare Quick Tunnel: `cloudflared tunnel --url http://localhost:8000`
پس از اجرا یک آدرس HTTPS با دامنه `trycloudflare.com` نمایش داده می‌شود. ترمینال را باز نگه دارید. آدرس را در مرورگر با `/health` آزمایش کنید. این آدرس موقت است و با راه‌اندازی مجدد تونل تغییر می‌کند؛ برای Production مناسب نیست.

## ۲. ساخت Credential در n8n
در n8n Cloud به Credentials بروید و یک credential از نوع Header Auth / HTTP Header Auth بسازید. نام: `Northstar CRM API Key`؛ نام Header: `X-API-Key`؛ مقدار: API_KEY فعلی CRM. مقدار کلید را در متن Workflow، Code node یا تصویر قرار ندهید.

اگر قابلیت Variables در پلن n8n شما فعال است، متغیر `NORTHSTAR_CRM_BASE_URL` را با آدرس HTTPS تونل (بدون اسلش انتهایی) بسازید. در غیر این صورت URL داخل هر HTTP Request را مستقیم با آدرس تونل جایگزین کنید.

## ۳. Import کردن Workflow شماره ۱
۱. در n8n گزینه Add workflow را بزنید و از منوی Workflow گزینه Import from File را انتخاب کنید.
۲. فایل `01-connection-test.json` را انتخاب کنید.
۳. در Node با نام `Check CRM Integration API` credential ساخته‌شده را انتخاب کنید.
۴. URL هر دو HTTP Request را بررسی کنید. اگر Variable ندارید، expression مربوط به `NORTHSTAR_CRM_BASE_URL` را با URL تونل جایگزین کنید.
۵. Execute Workflow را بزنید. خروجی Node آخر باید `connection: success` باشد.

## ۴. Import کردن Workflow شماره ۲ (مانیتور امن Outbox)
فایل `02-outbox-monitor-safe-test.json` را Import کنید و همان Header Auth credential را در Node `Read Pending CRM Events` انتخاب کنید. URL را تنظیم کنید. Workflow را ابتدا دستی اجرا کنید و تا زمان موفقیت تست اول، آن را فعال نکنید.

این Workflow فقط رویدادهای pending را می‌خواند و نمایش می‌دهد؛ عمداً هیچ رویدادی را acknowledge نمی‌کند. تا زمانی که تمام مراحل پردازش، retry و مدیریت خطا ساخته و آزمایش نشده‌اند، تأیید رویداد را اضافه نکنید.

## ۵. آزمایش اولیه
یک Lead آزمایشی با نام `n8n Integration Test` در CRM ایجاد کنید. Workflow دوم را دستی اجرا کنید. باید رویداد `lead.created` با `lead_id` در خروجی مشاهده شود و وضعیت آن همچنان pending بماند. فعلاً ارسال پیام واقعی یا پاسخ خودکار AI را فعال نکنید.

## امنیت و چرخش کلیدها
آرشیو اصلی شامل فایل‌های محیطی محلی `.env` و `frontend/.env.local` بوده است. نسخه تحویلی این فایل‌ها را ندارد. کلیدهای API، رمز دیتابیس، OpenAI key، Telegram token و webhook secret موجود در آرشیو را افشاشده فرض کنید: کلید OpenAI را revoke/rotate کنید؛ اگر Telegram token واقعی بوده، از BotFather تعویض کنید؛ API Key و رمز دیتابیس و webhook secret را نیز در `.env` عوض کنید و Credential متناظر n8n را به‌روزرسانی کنید. هیچ‌کدام را در GitHub قرار ندهید.

## مراحل بعدی پس از موفقیت اتصال
۱. Lead Created → Fetch Lead → AI qualification → اعتبارسنجی خروجی → ذخیره تحلیل در CRM → acknowledge فقط پس از موفقیت تمام مراحل.
۲. Telegram Incoming Message → اعتبارسنجی → ایجاد/تطبیق Lead با Idempotency-Key → ساخت پیش‌نویس AI → تأیید انسانی → ارسال.
۳. High Priority Lead → اعلان به مسئول فروش و ساخت Task.
۴. Follow-up Scheduler → بررسی Taskهای سررسیدشده و اطلاع‌رسانی؛ بدون تماس خودکار با مشتری تا زمان تأیید.
۵. Error Handler → ثبت خطا بدون ذخیره Secret یا اطلاعات شخصی غیرضروری.

فعلاً فقط Workflow شماره ۱ را Import و آزمایش کنید.


## تنظیم امن Workflow 04 برای ارسال پاسخ تأییدشده

- در Backend، متغیر `N8N_NOTIFICATION_WEBHOOK_URL` باید آدرس Production مربوط به Workflow 04 باشد؛ نه `webhook-test`.
- در Backend، متغیر `N8N_SHARED_SECRET` را با یک مقدار تصادفی قوی تنظیم کنید.
- در Credential از نوع Header Auth در n8n، نام Header باید دقیقاً `X-Northstar-Webhook-Secret` باشد و مقدار آن با `N8N_SHARED_SECRET` در Backend یکسان باشد.
- Workflow 04 فقط وقتی پیام را ارسال می‌کند که هر دو مقدار `approved=true` و `send_enabled=true` باشند.
- برای ایمیل، گیرنده باید با ایمیل ثبت‌شده همان Lead یکسان باشد. برای تلگرام، شناسه عددی chat ID لازم است.
- اگر Backend وضعیت `delivery_unknown` برگرداند، پیش از هر تلاش مجدد ابتدا Executions در Workflow 04 را بررسی کنید تا پیام تکراری ارسال نشود.
