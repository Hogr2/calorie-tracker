-- 006_add_is_archived.sql
-- أرشفة الأطعمة بدل حذفها (انظر docs/TASK-CATEGORIES-ARCHIVE.md):
-- entries.food_id عليه ON DELETE RESTRICT عمداً — السجل التاريخي لا يُمحى.
-- الأكلة المؤرشفة تختفي من منتقي الوجبات وتبقى في السجل و/admin.
-- الحذف النهائي مسموح فقط لأكلة لم تُستخدم في أي وجبة قط.

alter table foods
  add column is_archived boolean not null default false;
