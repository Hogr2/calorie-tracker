-- 008_add_progress_style.sql
-- شكل مؤشر التقدم اليومي: شريط أفقي / حلقة دائرية / مقاطع.
-- القائمة الكاملة في lib/settings.ts — أي شكل جديد يُضاف هناك وفي هذا القيد.

alter table settings
  add column progress_style text not null default 'bar'
  constraint settings_progress_style_valid
  check (progress_style in ('bar', 'ring', 'segments'));
