-- لمشروع Supabase جديد وفارغ فقط. شغّله مرة واحدة في SQL Editor.
begin;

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


-- 003_add_food_metadata.sql
-- إضافة بيانات وصفية لجدول foods:
-- الأكلات المركّبة والبيتية (كبسة، مرسة، محشوش) سعراتها تقديرية
-- وتختلف من بيت لبيت، بينما الأكلات المفردة (تمر، رز، صدر دجاج)
-- أرقامها موثوقة. يجب التمييز بينهما بصدق.

alter table foods
  add column notes text,                                -- ملاحظة عن الأكلة أو مصدر الرقم
  add column is_estimate boolean not null default false; -- هل السعرات تقديرية أم موثوقة؟


-- 004_seed_foods.sql
--
-- ⚠️ تنبيه: أرقام السعرات للأكلات الإقليمية
-- (مرسة، مغش لحم، محشوش، خبز خمير، لحوح، سمك مكشن)
-- مولّدة من نموذج لغوي (LLM) وغير محقّقة من أي مصدر غذائي معتمد.
-- يجب استبدالها لاحقاً ببيانات حقيقية من المستخدمة.
--
-- بيانات أولية: أطعمة موثوقة وأطعمة تقديرية، مع حصة واحدة على الأقل لكل أكلة
-- التصنيفات المعتمدة حصراً:
-- نشويات، لحوم، بحريات، مخبوزات، حلويات، سناكس، مشروبات، أطباق رئيسية

-- أرقام موثوقة (is_estimate = false)
insert into foods (name_ar, category, calories_per_100g, is_estimate, notes) values
  ('رز أبيض مطبوخ',   'نشويات',        130, false, null),
  ('صدر دجاج مشوي',   'لحوم',          165, false, null),
  ('تمر (خلاص/سكري)', 'سناكس',         282, false, null),
  ('قهوة سعودية',     'مشروبات',         2, false, null);

-- تقديرية (is_estimate = true) — أكل مركّب/بيتي
insert into foods (name_ar, category, calories_per_100g, is_estimate, notes) values
  ('كبسة دجاج',  'أطباق رئيسية', 165, true, null),
  ('مرسة',       'حلويات',       280, true, 'طبق جازاني: موز وخبز وعسل وسمن'),
  ('مغش لحم',    'أطباق رئيسية', 140, true, 'لحم وخضار في إناء حجري'),
  ('محشوش',      'لحوم',         350, true, 'لحم مقلي بالشحم والبهارات'),
  ('خبز خمير',   'مخبوزات',      230, true, 'خبز جازاني من الذرة الرفيعة'),
  ('لحوح',       'مخبوزات',      180, true, 'خبز رقيق يشبه الكريب'),
  ('سمك مكشن',   'بحريات',       120, true, 'سمك مع إدام وطماطم');

-- الحصص: حصة واحدة على الأقل لكل أكلة
insert into portions (food_id, label, grams)
select id, p.label, p.grams
from foods f
join (values
  ('رز أبيض مطبوخ',   'صحن متوسط',    250),
  ('صدر دجاج مشوي',   'صدر واحد',     150),
  ('تمر (خلاص/سكري)', 'حبة',           10),
  ('قهوة سعودية',     'فنجال',         30),
  ('كبسة دجاج',       'صحن متوسط',    350),
  ('مرسة',            'طبق صغير',     150),
  ('مغش لحم',         'صحن فردي',     300),
  ('محشوش',           'صحن صغير',     150),
  ('خبز خمير',        'رغيف',          90),
  ('لحوح',            'قرص',           60),
  ('سمك مكشن',        'سمكة متوسطة',  250)
) as p(name_ar, label, grams)
  on f.name_ar = p.name_ar;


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


-- 006_add_is_archived.sql
-- أرشفة الأطعمة بدل حذفها (انظر docs/TASK-CATEGORIES-ARCHIVE.md):
-- entries.food_id عليه ON DELETE RESTRICT عمداً — السجل التاريخي لا يُمحى.
-- الأكلة المؤرشفة تختفي من منتقي الوجبات وتبقى في السجل و/admin.
-- الحذف النهائي مسموح فقط لأكلة لم تُستخدم في أي وجبة قط.

alter table foods
  add column is_archived boolean not null default false;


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


-- 008_add_progress_style.sql
-- شكل مؤشر التقدم اليومي: شريط أفقي / حلقة دائرية / مقاطع.
-- القائمة الكاملة في lib/settings.ts — أي شكل جديد يُضاف هناك وفي هذا القيد.

alter table settings
  add column progress_style text not null default 'bar'
  constraint settings_progress_style_valid
  check (progress_style in ('bar', 'ring', 'segments'));


-- 009_add_saved_meals.sql
-- وجبات محفوظة: تركيبة ثابتة من مكوّنات بمقادير محددة، تُسجَّل بضغطة واحدة.
-- لا يُخزَّن مجموع السعرات: يُحسب وقت القراءة من foods، حتى تنعكس أي
-- تصحيحات تجريها المستخدمة على سعرات المكوّنات تلقائياً (CLAUDE.md §4).

create table saved_meals (
  id uuid primary key default gen_random_uuid(),
  name_ar text not null,
  created_at timestamptz default now()
);

create table saved_meal_items (
  id uuid primary key default gen_random_uuid(),
  saved_meal_id uuid not null references saved_meals(id) on delete cascade,
  -- restrict مثل entries: أكلة داخل وجبة محفوظة لا يجوز أن تختفي تحتها
  food_id uuid not null references foods(id) on delete restrict,
  grams numeric not null check (grams > 0)
);

create index saved_meal_items_meal_id_idx on saved_meal_items (saved_meal_id);

-- نفس نموذج الأمان في 005/007: RLS مفعّل بلا أي policies —
-- المتصفح لا يصل، وخادم Next وحده يقرأ ويكتب عبر service_role
alter table saved_meals      enable row level security;
alter table saved_meal_items enable row level security;


-- 010_grant_service_role.sql
-- منذ 2026 لا يمنح Supabase صلاحيات الجداول الجديدة لأدوار الـ API تلقائياً،
-- فبناء القاعدة من الصفر في مشروع جديد يعطي "permission denied" بدون هذا الملف.
-- آمن للتشغيل على المشروع القديم أيضاً، ويمكن تكراره.

grant usage on schema public to service_role;
grant select, insert, update, delete
  on foods, portions, entries, settings, saved_meals, saved_meal_items
  to service_role;

-- المتصفح لا يصل إلى البيانات إطلاقاً (فوق RLS المفعّل بلا policies)
revoke all
  on foods, portions, entries, settings, saved_meals, saved_meal_items
  from anon, authenticated;


-- 011_more_foods.sql
-- أكلات شائعة إضافية مع حصة جاهزة لكل أكلة.
-- الأرقام تقريبية من المعرفة العامة ولم تُراجع على قاعدة غذائية.
-- is_estimate = true للأطباق المركّبة التي تختلف من بيت لبيت.
-- آمن للتكرار: الأكلة الموجودة بنفس الاسم لا تُضاف ولا تُعدّل.

with src(name_ar, category, kcal, est, label, grams) as (values
  ('خبز عربي أبيض',      'مخبوزات',      275, false, 'رغيف',          60),
  ('خبز بر',             'مخبوزات',      250, false, 'رغيف',          60),
  ('توست أبيض',          'مخبوزات',      265, false, 'شريحة',         28),
  ('كرواسون سادة',       'مخبوزات',      406, false, 'حبة',           60),
  ('معكرونة مسلوقة',     'نشويات',       158, false, 'صحن متوسط',    200),
  ('بطاطس مسلوقة',       'نشويات',        87, false, 'حبة متوسطة',   150),
  ('بطاطس مقلية',        'نشويات',       312, false, 'صحن صغير',     110),
  ('شوفان جاف',          'نشويات',       380, false, 'نص كوب',        40),
  ('لحم بقر مفروم مطبوخ','لحوم',         250, false, 'حصة',          100),
  ('كباب لحم',           'لحوم',         240, true,  'سيخ',           80),
  ('شيش طاووق',          'لحوم',         160, true,  'سيخ',          100),
  ('تونة معلبة بالماء',  'معلّبات',      116, false, 'علبة مصفّاة',  120),
  ('سلمون مشوي',         'بحريات',       206, false, 'قطعة',         150),
  ('روبيان مسلوق',       'بحريات',        99, false, 'حصة',          100),
  ('برياني دجاج',        'أطباق رئيسية', 170, true,  'صحن متوسط',    350),
  ('مندي دجاج',          'أطباق رئيسية', 175, true,  'صحن متوسط',    350),
  ('جريش',               'أطباق رئيسية', 120, true,  'صحن متوسط',    250),
  ('سليق',               'أطباق رئيسية', 145, true,  'صحن متوسط',    300),
  ('شاورما دجاج',        'أطباق رئيسية', 220, true,  'سندويتش',      200),
  ('برجر لحم',           'أطباق رئيسية', 255, true,  'حبة',          200),
  ('بيتزا جبن',          'أطباق رئيسية', 266, true,  'شريحة',        107),
  ('فول مدمس',           'معلّبات',      110, true,  'صحن صغير',     200),
  ('حمص بطحينة',         'معلّبات',      170, true,  'ملعقتان كبيرتان', 30),
  ('سمبوسة لحم مقلية',   'سناكس',        300, true,  'حبة',           40),
  ('شيبس بطاطس',         'سناكس',        536, false, 'كيس صغير',      25),
  ('لوز',                'سناكس',        579, false, 'حفنة',          28),
  ('فشار سادة',          'سناكس',        387, false, 'كوبان',         16),
  ('كنافة بالجبن',       'حلويات',       350, true,  'قطعة',         120),
  ('لقيمات',             'حلويات',       350, true,  'حبة',           15),
  ('شوكولاتة بالحليب',   'حلويات',       535, false, 'لوح صغير',      40),
  ('آيسكريم فانيلا',     'حلويات',       207, false, 'كرتان',        130),
  ('كيك شوكولاتة',       'حلويات',       370, true,  'قطعة',          80),
  ('شاي بالحليب والسكر', 'مشروبات',       45, true,  'كوب',          200),
  ('لاتيه بدون سكر',     'مشروبات',       55, true,  'كوب وسط',      350),
  ('عصير برتقال',        'مشروبات',       45, false, 'كوب',          250),
  ('مشروب غازي',         'مشروبات',       42, false, 'علبة',         330),
  ('تفاح',               'فواكه',         52, false, 'حبة متوسطة',   180),
  ('موز',                'فواكه',         89, false, 'حبة متوسطة',   118),
  ('برتقال',             'فواكه',         47, false, 'حبة متوسطة',   130),
  ('بطيخ',               'فواكه',         30, false, 'شريحة كبيرة',  280),
  ('فراولة',             'فواكه',         32, false, 'كوب',          150),
  ('خيار',               'خضار',          15, false, 'حبة',          100),
  ('طماطم',              'خضار',          18, false, 'حبة متوسطة',   120),
  ('سلطة خضراء بدون زيت','خضار',          20, true,  'صحن',          150),
  ('بيض مسلوق',          'ألبان وبيض',   155, false, 'حبة',           50),
  ('زبادي كامل الدسم',   'ألبان وبيض',    61, false, 'علبة',         170),
  ('لبنة',               'ألبان وبيض',   170, true,  'ملعقتان كبيرتان', 30),
  ('جبن شيدر',           'ألبان وبيض',   403, false, 'شريحة',         20),
  ('حليب كامل الدسم',    'ألبان وبيض',    61, false, 'كوب',          240)
), added as (
  insert into foods (name_ar, category, calories_per_100g, is_estimate)
  select s.name_ar, s.category, s.kcal, s.est from src s
  where not exists (select 1 from foods f where f.name_ar = s.name_ar)
  returning id, name_ar
)
insert into portions (food_id, label, grams)
select a.id, s.label, s.grams from added a join src s using (name_ar);


-- 012_catalog_synced.sql
-- يتذكر أي أكلات من data/foods.ts نُسخت إلى القاعدة، حتى لا ترجع
-- أكلة حذفتها المستخدمة أو غيّرت اسمها.

create table catalog_synced (
  name text primary key,
  food_id uuid references foods(id) on delete set null
);

alter table catalog_synced enable row level security;
grant select, insert, update, delete on catalog_synced to service_role;
revoke all on catalog_synced from anon, authenticated;

commit;
