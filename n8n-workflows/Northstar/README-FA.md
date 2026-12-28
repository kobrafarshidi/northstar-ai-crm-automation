# Northstar CRM — بسته Workflowهای n8n

این پوشه شامل پنج فایل JSON قابل Import در n8n Cloud است. فایل‌ها عمداً هیچ کلید یا رمز واقعی ندارند.

## محتویات و سطح آمادگی

| فایل | کاربرد | وضعیت |
|---|---|---|
| `01_Northstar_Lead_Processing.json` | خواندن Outbox، دریافت Lead، تحلیل AI، ذخیره تحلیل و Ack پس از موفقیت | آماده تست پس از تنظیم URL و Credentials |
| `02_Northstar_Human_Approval.json` | دریافت درخواست بررسی انسانی | اسکلت امن؛ تصمیم Approve/Reject هنوز در CRM ذخیره نمی‌شود |
| `03_Northstar_Followup_Scheduler.json` | خواندن Taskها و تهیه گزارش Taskهای سررسیدشده | فقط گزارش؛ پیام ارسال یا Task تغییر نمی‌دهد |
| `04_Northstar_Notifications.json` | دریافت درخواست اعلان و کنترل approval | امن و غیرفعال برای ارسال واقعی؛ Telegram/Email متصل نیست |
| `05_Northstar_Error_Handling.json` | دریافت خطای Workflow و آماده‌سازی جزئیات | خطا را در اجرای n8n ثبت/نمایش می‌دهد؛ اعلان بیرونی ندارد |

**مهم:** فقط Workflow 01 چرخه اصلی پردازش Lead را اجرا می‌کند. Workflowهای 02 تا 04 عمداً به‌عنوان scaffold امن باقی مانده‌اند، چون endpointهای قطعی تأیید انسانی، سیاست پیگیری و ارسال اعلان در مشخصات فعلی تأیید نشده‌اند. این‌ها را production-ready فرض نکنید.

## نصب و تنظیم

1. در n8n Cloud از منوی Workflows گزینه Import from File را انتخاب کنید.
2. هر JSON را جداگانه Import کنید.
3. در تمام HTTP Requestهای CRM، مقدار `https://YOUR_CRM_BASE_URL` را با Base URL واقعی Backend جایگزین کنید؛ فقط دامنه، بدون `/` انتهایی.
4. در هر Node از نوع HTTP Request مربوط به CRM، بخش Authentication را روی `Generic Credential Type` و نوع Credential را روی `Header Auth` بگذارید؛ Credential را انتخاب کنید:
   - Header Name: `X-API-Key`
   - Header Value: مقدار `API_KEY` از فایل محلی `.env`
   - پس از اتصال Credential، Header دستی با مقدار `REPLACE_WITH_N8N_CREDENTIAL` را از فهرست Header Parameters حذف کنید تا مقدار نمونه ارسال نشود.
5. در Node مربوط به OpenAI در Workflow 01، Credential از نوع Header Auth جداگانه بسازید/انتخاب کنید:
   - Header Name: `Authorization`
   - Header Value: `Bearer <OPENAI_API_KEY>`
   - Header دستی Authorization با مقدار نمونه را حذف کنید؛ `Content-Type: application/json` را نگه دارید.
6. Credential واقعی را در JSON، GitHub یا چت قرار ندهید. فایل‌های JSON فقط placeholder دارند.
7. ابتدا Workflow 01 را دستی اجرا و نتیجه را در CRM بررسی کنید. سپس در صورت موفقیت، Workflow را Active کنید تا Schedule Trigger پنج‌دقیقه‌ای کار کند.

## نکات مهم Workflow 01

- Manual Trigger برای تست دستی و Schedule Trigger برای اجرای دوره‌ای پنج‌دقیقه‌ای وجود دارد.
- Outbox event فقط پس از موفقیت ذخیره تحلیل در CRM Ack می‌شود.
- خطا در دریافت/تحلیل/ذخیره باید مانع Ack شود.
- endpointهای استفاده‌شده:
  - `GET /api/integrations/outbox?limit=50`
  - `GET /api/leads/{lead_id}`
  - `POST /api/leads/{lead_id}/analysis`
  - `POST /api/integrations/outbox/{event_id}/ack`
- پاسخ واقعی endpointها باید با خروجی‌های n8n و API فعلی پروژه تطبیق داده شود. به‌خصوص شکل پاسخ Outbox و Tasks ممکن است در نسخه‌های بعدی فرق کند.

## Workflow 02 تا 05

- Workflow 02 فقط درخواست approval را دریافت و پاسخ `pending` می‌دهد؛ تصمیم واقعی را ثبت نمی‌کند.
- Workflow 03 روزی یک بار Taskها را می‌خواند و فقط گزارش آماده می‌کند.
- Workflow 04 هیچ پیام واقعی ارسال نمی‌کند؛ حتی با `approved=true` ارسال تا زمان اتصال Node و Credential واقعی خاموش است.
- Workflow 05 باید در تنظیمات Error Workflow برای Workflowهای موردنظر انتخاب شود. خودش به‌صورت خودکار به همه Workflowها متصل نمی‌شود.

## امنیت و GitHub

- `.env`, `.env.local`, API keys, Telegram tokens و Credential exports را commit نکنید.
- از `.env.example` فقط با مقادیر خالی/نمونه استفاده کنید.
- فایل‌های JSON این بسته فاقد secret واقعی هستند؛ مقادیر `REPLACE_WITH_...` placeholder هستند.
- Workflowها را پیش از استفاده روی داده واقعی با داده آزمایشی بررسی کنید.
