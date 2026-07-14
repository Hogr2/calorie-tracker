-- 001_initial_schema.sql
-- المخطط الأولي لقاعدة بيانات متتبع السعرات

-- جدول الأطعمة
create table foods (
  id uuid primary key default gen_random_uuid(),
  name_ar text not null,                 -- الاسم بالعربية
  category text,                         -- مثل: رز، لحوم، خبز، حلويات
  calories_per_100g numeric not null,
  created_at timestamptz default now()
);

-- جدول الحصص (مقادير جاهزة لكل طعام)
create table portions (
  id uuid primary key default gen_random_uuid(),
  food_id uuid references foods(id) on delete cascade,
  label text not null,                   -- مثل: "صحن متوسط"، "رغيف"
  grams numeric not null
);

-- جدول السجل: ما أُكل فعلاً
create table entries (
  id uuid primary key default gen_random_uuid(),
  food_id uuid references foods(id) on delete restrict,
  grams numeric not null,
  -- السعرات محسوبة ومخزّنة وقت الإضافة، ولا تُحسب لاحقاً من foods:
  -- لو صُحّحت سعرات أكلة مستقبلاً يجب ألا يتغيّر السجل التاريخي
  calories numeric not null,
  eaten_at timestamptz not null default now(),
  created_at timestamptz default now()
);

-- أغلب الاستعلامات ستكون بحسب اليوم
create index entries_eaten_at_idx on entries (eaten_at);

-- تفعيل Row Level Security
alter table foods enable row level security;
alter table portions enable row level security;
alter table entries enable row level security;

-- ⚠️ policies مؤقتة: تسمح بكل العمليات لدور anon
-- المشروع حالياً بلا auth ومستخدم واحد فقط.
-- يجب تشديد هذه الـ policies (ربطها بـ auth.uid) عند إضافة المصادقة.
create policy "temp anon full access" on foods
  for all to anon using (true) with check (true);

create policy "temp anon full access" on portions
  for all to anon using (true) with check (true);

create policy "temp anon full access" on entries
  for all to anon using (true) with check (true);
