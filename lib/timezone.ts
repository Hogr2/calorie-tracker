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

// حدود يوم سابق بتوقيت الرياض: daysAgo=1 أمس، 2 قبل أمس، وهكذا
export function riyadhDayRangeAgo(
  daysAgo: number,
  now: Date = new Date()
): { start: Date; end: Date } {
  const { start, end } = riyadhDayRange(now);
  return {
    start: new Date(start.getTime() - daysAgo * DAY_MS),
    end: new Date(end.getTime() - daysAgo * DAY_MS),
  };
}

// الأسبوع الثابت: يبدأ السبت وينتهي الجمعة،
// فيتجدد تلقائياً كل سبت بلا أي زر. daysSinceSaturday: 0 سبت … 6 جمعة.
// حساب اليوم عبر رقم اليوم منذ Epoch (يوم 0 = خميس 1970-01-01، فالسبت = 2 mod 7)
export function riyadhWeekRange(now: Date = new Date()): {
  start: Date;
  end: Date;
  daysSinceSaturday: number;
} {
  const { start: todayStart } = riyadhDayRange(now);
  const dayNumber = Math.floor(
    (todayStart.getTime() + RIYADH_OFFSET_MS) / DAY_MS
  );
  const daysSinceSaturday = ((dayNumber % 7) - 2 + 7) % 7;
  const start = new Date(todayStart.getTime() - daysSinceSaturday * DAY_MS);
  return { start, end: new Date(start.getTime() + 7 * DAY_MS), daysSinceSaturday };
}

// ساعة اليوم الحالية بتوقيت الرياض (0..23) — لتنبيه «النقصان المسائي»
export function riyadhHour(now: Date = new Date()): number {
  return new Date(now.getTime() + RIYADH_OFFSET_MS).getUTCHours();
}

// التاريخ الرياضي بصيغة YYYY-MM-DD — يُستخدم في روابط صفحات الأيام /day/…
export function riyadhIsoDate(date: Date): string {
  const shifted = new Date(date.getTime() + RIYADH_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// حدود يوم رياضي محدد بتاريخه (YYYY-MM-DD). null لأي مدخل غير صالح —
// المسار /day/[date] يستقبل نصاً حراً من URL فيجب رفض العبث بهدوء.
export function riyadhDayRangeFor(
  isoDate: string
): { start: Date; end: Date } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const utcMidnight = Date.UTC(y, m - 1, d);
  // يرفض التواريخ الملتفة مثل 2026-02-31 (يقبلها Date.UTC بالتدوير)
  const check = new Date(utcMidnight);
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    return null;
  }
  const start = new Date(utcMidnight - RIYADH_OFFSET_MS);
  return { start, end: new Date(start.getTime() + DAY_MS) };
}

// تاريخ اليوم بصيغة يوم/شهر (مثل 17/7) بتوقيت الرياض — أرقام لاتينية
// كبقية أرقام التطبيق. الحساب بإزاحة ثابتة ثم قراءة UTC، بلا locale.
export function riyadhDayMonth(date: Date): string {
  const shifted = new Date(date.getTime() + RIYADH_OFFSET_MS);
  return `${shifted.getUTCDate()}/${shifted.getUTCMonth() + 1}`;
}

// اسم اليوم بالعربية (الخميس، الجمعة…) لليوم الرياضي الذي يحوي هذه اللحظة
export function riyadhWeekdayName(date: Date): string {
  return new Intl.DateTimeFormat("ar", {
    weekday: "long",
    timeZone: RIYADH_TIME_ZONE,
  }).format(date);
}

export function formatRiyadhTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("ar-SA", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: RIYADH_TIME_ZONE,
  });
}
