-- 005_lock_down_rls.sql
-- إغلاق قاعدة البيانات نهائياً أمام المتصفح (انظر docs/TASK-AUTH-RLS.md)

-- إزالة الـ policies المؤقتة المفتوحة
drop policy if exists "temp anon full access" on foods;
drop policy if exists "temp anon full access" on portions;
drop policy if exists "temp anon full access" on entries;

-- RLS يبقى مفعّلاً. مع RLS مفعّل وبدون أي policies، يرفض Postgres
-- كل شيء لدوري anon و authenticated. هذا هو المطلوب بالضبط:
-- المتصفح يجب ألا يملك أي وصول لقاعدة البيانات.
--
-- خادم Next.js يتصل بمفتاح service_role الذي يتجاوز RLS كلياً،
-- فكل الوصول يمر عبر كود الخادم فقط.

alter table foods    enable row level security;
alter table portions enable row level security;
alter table entries  enable row level security;
