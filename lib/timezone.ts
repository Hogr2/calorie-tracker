// المنطقة الزمنية الثابتة للتطبيق: المستخدمة في جدة.
// Asia/Riyadh = UTC+3 دائماً، بلا توقيت صيفي، لذا الإزاحة الثابتة صحيحة.
// لا تعتمد أبداً على توقيت السيرفر أو المتصفح (انظر CLAUDE.md).

export const RIYADH_TIME_ZONE = "Asia/Riyadh";

const RIYADH_OFFSET_MS = 3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

// بداية ونهاية اليوم الحالي بتوقيت الرياض (كحدود UTC للاستعلام)
export function riyadhDayRange(now: Date = new Date()): {
  start: Date;
  end: Date;
} {
  const shifted = now.getTime() + RIYADH_OFFSET_MS;
  const startMs = Math.floor(shifted / DAY_MS) * DAY_MS - RIYADH_OFFSET_MS;
  return { start: new Date(startMs), end: new Date(startMs + DAY_MS) };
}

export function formatRiyadhTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("ar-SA", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: RIYADH_TIME_ZONE,
  });
}
