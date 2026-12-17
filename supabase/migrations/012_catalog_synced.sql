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
