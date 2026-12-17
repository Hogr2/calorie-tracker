-- 007_add_settings.sql
-- نطاق يومي اختياري. لا أرقام افتراضية ولا صف مبدئي: الميزة مطفأة
-- حتى تدخل صاحبة التطبيق أرقامها بنفسها من صفحة «أكلاتي».

create table settings (
  -- صف واحد فقط (singleton): المفتاح ثابت = 1 و check يمنع غيره
  id smallint primary key default 1,
  daily_min numeric not null,
  daily_max numeric not null,
  constraint settings_singleton check (id = 1),
  constraint settings_range_valid check (daily_min > 0 and daily_min <= daily_max)
);

-- نفس نموذج الأمان في 005: RLS مفعّل بلا أي policies —
-- المتصفح لا يصل، وخادم Next وحده يقرأ ويكتب عبر service_role
alter table settings enable row level security;
