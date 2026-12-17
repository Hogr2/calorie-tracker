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
