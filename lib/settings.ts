// إعدادات العرض — المصدر الوحيد لأشكال مؤشر التقدم.
// يطابق قيد CHECK في هجرة 008: أي إضافة هنا تحتاج هجرة توسّع القيد.

export const PROGRESS_STYLES = ["bar", "ring", "segments"] as const;

export type ProgressStyle = (typeof PROGRESS_STYLES)[number];

export const PROGRESS_STYLE_LABELS: Record<ProgressStyle, string> = {
  bar: "شريط أفقي",
  ring: "حلقة دائرية",
  segments: "مقاطع",
};

export const DEFAULT_PROGRESS_STYLE: ProgressStyle = "bar";
