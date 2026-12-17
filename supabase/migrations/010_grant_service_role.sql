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
