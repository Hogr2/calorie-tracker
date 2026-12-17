import Link from "next/link";
import { createServiceClient, hasDatabase } from "@/lib/supabase";
import { requireAuth } from "@/lib/auth";
import {
  riyadhDayRange,
  riyadhWeekRange,
  riyadhWeekdayName,
  riyadhDayMonth,
  riyadhIsoDate,
  formatRiyadhTime,
} from "@/lib/timezone";
import {
  DEFAULT_PROGRESS_STYLE,
  PROGRESS_STYLES,
  type ProgressStyle,
} from "@/lib/settings";
import { deleteEntry } from "@/app/actions";
import AddMeal from "@/app/add-meal";
import DayCountdown from "@/app/day-countdown";
import Header from "@/app/header";
import OfflineHome from "@/app/offline-home";
import OfflineSync from "@/app/offline-sync";
import { syncCatalog } from "@/lib/catalog";

export const dynamic = "force-dynamic";

type Entry = {
  id: string;
  grams: number;
  calories: number;
  eaten_at: string;
  foods: { name_ar: string } | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;

export default async function Home() {
  await requireAuth();

  if (!hasDatabase()) {
    return <OfflineHome phoneOnly />;
  }

  const supabase = createServiceClient();
  await syncCatalog(supabase);
  const { start: dayStart, end: dayEnd } = riyadhDayRange();
  const { start: weekStart, daysSinceSaturday } = riyadhWeekRange();

  const [entriesRes, foodsRes, portionsRes, weekRes, settingsRes, savedRes] =
    await Promise.all([
      supabase
        .from("entries")
        .select("id, grams, calories, eaten_at, foods(name_ar)")
        .gte("eaten_at", dayStart.toISOString())
        .lt("eaten_at", dayEnd.toISOString())
        .order("eaten_at", { ascending: false }),
      supabase
        .from("foods")
        .select("id, name_ar, category, is_estimate")
        .eq("is_archived", false) // المؤرشف يختفي من المنتقي، لا من السجل
        .order("category")
        .order("name_ar"),
      supabase.from("portions").select("food_id, label, grams"),
      // أيام الأسبوع الحالي السابقة لليوم (السبت → أمس)؛ اليوم يُحسب أعلاه
      supabase
        .from("entries")
        .select("calories, eaten_at")
        .gte("eaten_at", weekStart.toISOString())
        .lt("eaten_at", dayStart.toISOString()),
      supabase
        .from("settings")
        .select("daily_min, daily_max, progress_style")
        .eq("id", 1)
        .maybeSingle(),
      supabase
        .from("saved_meals")
        .select("id, name_ar, saved_meal_items(grams, foods(calories_per_100g, is_estimate))")
        .order("created_at", { ascending: false }),
    ]);

  const error =
    entriesRes.error ?? foodsRes.error ?? portionsRes.error ?? weekRes.error;
  if (error) {
    console.error("supabase:", error.message);
    return <OfflineHome />;
  }

  // النطاق اختياري ومطفأ افتراضياً: لا صف في settings = لا مؤشر ولا أرقام
  const dailyMin = Number(settingsRes.data?.daily_min) || 0;
  const dailyMax = Number(settingsRes.data?.daily_max) || 0;
  const hasRange = dailyMin > 0 && dailyMax >= dailyMin;
  const styleRaw = settingsRes.data?.progress_style;
  const progressStyle: ProgressStyle = (PROGRESS_STYLES as readonly string[]).includes(
    String(styleRaw)
  )
    ? (styleRaw as ProgressStyle)
    : DEFAULT_PROGRESS_STYLE;

  const entries = (entriesRes.data ?? []) as unknown as Entry[];
  const total = entries.reduce((sum, entry) => sum + entry.calories, 0);

  // الوجبات المحفوظة لمبدّل «وجبة محفوظة» في نموذج الإضافة. خطؤها غير
  // قاتل عمداً: قبل تطبيق هجرة 009 تعمل الرئيسية بدون الميزة بدل أن تنكسر
  type SavedMealRow = {
    id: string;
    name_ar: string;
    saved_meal_items: {
      grams: number;
      foods: { calories_per_100g: number; is_estimate: boolean } | null;
    }[];
  };
  const savedMeals = ((savedRes.data ?? []) as unknown as SavedMealRow[]).map(
    (meal) => ({
      id: meal.id,
      name_ar: meal.name_ar,
      total: Math.round(
        meal.saved_meal_items.reduce(
          (sum, item) =>
            sum + (item.grams * (item.foods?.calories_per_100g ?? 0)) / 100,
          0
        )
      ),
      is_estimate: meal.saved_meal_items.some((item) => item.foods?.is_estimate),
    })
  );

  // تجميع أيام الأسبوع: الفهرس = كم يوماً منذ السبت (0..6).
  // نتتبّع أيضاً أي الأيام فيها تسجيلات أصلاً: يوم لم يُدوَّن مجموعه صفر،
  // لكنه لا يُعامل كيوم نقصان حقيقي — غياب التدوين ليس صياماً
  const weekTotals = [0, 0, 0, 0, 0, 0, 0];
  const weekHasEntries = [false, false, false, false, false, false, false];
  for (const row of (weekRes.data ?? []) as { calories: number; eaten_at: string }[]) {
    const i = Math.floor(
      (new Date(row.eaten_at).getTime() - weekStart.getTime()) / DAY_MS
    );
    if (i >= 0 && i < 7) {
      weekTotals[i] += row.calories;
      weekHasEntries[i] = true;
    }
  }
  weekTotals[daysSinceSaturday] = total;
  weekHasEntries[daysSinceSaturday] = entries.length > 0;

  const weekDays = weekTotals.map((dayTotal, i) => {
    const dayDate = new Date(weekStart.getTime() + i * DAY_MS);
    return {
      i,
      name: riyadhWeekdayName(dayDate),
      date: riyadhDayMonth(dayDate),
      iso: riyadhIsoDate(dayDate),
      total: Math.round(dayTotal),
      hasEntries: weekHasEntries[i],
      isToday: i === daysSinceSaturday,
      isFuture: i > daysSinceSaturday,
    };
  });
  const weekTotal = Math.round(
    weekTotals.reduce((sum, dayTotal) => sum + dayTotal, 0)
  );
  const weekAverage = Math.round(weekTotal / (daysSinceSaturday + 1));
  const weekMin = dailyMin * 7;
  const weekMax = dailyMax * 7;
  const weekFillPercent = hasRange
    ? Math.min((weekTotal / weekMax) * 100, 100)
    : 0;

  // النطاق مرجع لا حكم (CLAUDE.md §1): تجاوزه أو عدم بلوغه لا يغيّر
  // لوناً ولا نصاً. الرقم يكبر فقط.
  const fillPercent = hasRange ? Math.min((total / dailyMax) * 100, 100) : 0;
  const minTickPercent = hasRange ? (dailyMin / dailyMax) * 100 : 0;

  // هندسة الحلقة الدائرية (شكل ring): نصف قطر ومحيط وموضع نقطة الحد الأدنى
  const RING_R = 52;
  const RING_C = 2 * Math.PI * RING_R;
  const minAngle = (minTickPercent / 100) * 2 * Math.PI;
  const minDotX = 60 + RING_R * Math.cos(minAngle);
  const minDotY = 60 + RING_R * Math.sin(minAngle);
  const filledSegments = Math.round(fillPercent / 10);

  return (
    <main className="mx-auto w-full max-w-md px-5 pb-12 pt-4 space-y-6 page-in">
      <Header current="home" />
      <OfflineSync />

      {/* الرقم هو البطل البصري: كبير وواضح ومحايد تماماً */}
      <section className="rounded-3xl bg-surface border border-line px-6 py-8 text-center">
        <p className="text-sm text-muted">مجموع اليوم</p>

        {hasRange && progressStyle === "ring" ? (
          /* الحلقة تلف حول الرقم نفسه؛ النقطة البيضاء = موضع الحد الأدنى */
          <div className="relative mx-auto mt-4 size-48">
            <svg viewBox="0 0 120 120" className="size-full -rotate-90">
              <circle
                cx="60"
                cy="60"
                r={RING_R}
                fill="none"
                stroke="var(--accent-soft)"
                strokeWidth="10"
              />
              <circle
                className="ring-fill"
                cx="60"
                cy="60"
                r={RING_R}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={`${(fillPercent / 100) * RING_C} ${RING_C}`}
              />
              <circle cx={minDotX} cy={minDotY} r="3" fill="var(--surface)" />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <p className="text-5xl font-bold tabular-nums leading-none">
                {total}
              </p>
              <p className="mt-1 text-sm text-muted">سعرة</p>
            </div>
          </div>
        ) : (
          <>
            <p className="mt-2 text-6xl font-bold tabular-nums leading-none">
              {total}
            </p>
            <p className="mt-2 text-sm text-muted">سعرة حرارية</p>
            {hasRange && (
            <div className="mt-6">
              {progressStyle === "segments" ? (
                <div className="flex gap-1.5">
                  {Array.from({ length: 10 }, (_, i) => (
                    <div
                      key={i}
                      className={`h-2 flex-1 rounded-full ${
                        i < filledSegments ? "bg-accent" : "bg-accent-soft"
                      }`}
                    />
                  ))}
                </div>
              ) : (
                <div className="relative h-2 rounded-full bg-accent-soft overflow-hidden">
                  <div
                    className="h-full rounded-full progress-fill bg-accent"
                    style={{ width: `${fillPercent}%` }}
                  />
                  <div
                    className="absolute top-0 h-full w-0.5 bg-surface"
                    style={{ insetInlineStart: `${minTickPercent}%` }}
                  />
                </div>
              )}
            </div>
            )}
          </>
        )}

        {hasRange && (
          <p className="mt-3 text-sm text-muted">
            النطاق اليومي {dailyMin}–{dailyMax}
          </p>
        )}
        <div className="mt-2 flex justify-center">
          <DayCountdown dayEndIso={dayEnd.toISOString()} />
        </div>
      </section>

      <AddMeal
        foods={foodsRes.data ?? []}
        portions={portionsRes.data ?? []}
        savedMeals={savedMeals}
      />

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted px-1">ما أُكل اليوم</h2>
        {entries.length === 0 ? (
          <p className="text-muted text-sm px-1">لا شيء مسجّل اليوم بعد.</p>
        ) : (
          <ul className="space-y-2">
            {entries.map((entry) => (
              <li
                key={entry.id}
                className="flex items-center gap-3 rounded-2xl bg-surface border border-line px-4 py-3 card-in"
              >
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">
                    {entry.foods?.name_ar ?? "؟"}
                  </p>
                  <p className="text-sm text-muted">
                    {entry.grams}غ · {entry.calories} سعرة ·{" "}
                    {formatRiyadhTime(entry.eaten_at)}
                  </p>
                </div>
                <form action={deleteEntry}>
                  <input type="hidden" name="id" value={entry.id} />
                  <button
                    type="submit"
                    className="text-sm text-muted min-h-11 min-w-11 inline-flex items-center justify-center rounded-xl"
                  >
                    حذف
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* تقويم الأسبوع (سبت → جمعة): يتجدد تلقائياً كل سبت — لا يحتاج أي زر،
          والأيام الماضية تبقى محفوظة في السجل. أرقام محايدة، لا ألوان إنذار. */}
      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted px-1">هذا الأسبوع</h2>
        <div className="rounded-3xl bg-surface border border-line p-4 space-y-4">
          {/* الأيام الماضية واليوم بطاقات ذاكرة: النقر يفتح تفاصيل وجبات
              ذلك اليوم في /day/[date]. الأيام القادمة غير قابلة للنقر. */}
          <div className="grid grid-cols-7 gap-1.5">
            {weekDays.map((day) => {
              const tileClass = `rounded-xl border px-1 py-2 text-center ${
                day.isToday ? "border-accent bg-accent-soft" : "border-line"
              } ${day.isFuture ? "" : "hover:border-accent"}`;
              const tileContent = (
                <>
                  <p className="text-[10px] text-muted truncate">{day.name}</p>
                  <p className="text-[10px] text-muted tabular-nums" dir="ltr">
                    {day.date}
                  </p>
                  <p className="mt-1 text-xs font-medium tabular-nums">
                    {day.isFuture ? "—" : day.total}
                  </p>
                </>
              );
              return day.isFuture ? (
                <div key={day.i} className={tileClass}>
                  {tileContent}
                </div>
              ) : (
                <Link key={day.i} href={`/day/${day.iso}`} className={`block ${tileClass}`}>
                  {tileContent}
                </Link>
              );
            })}
          </div>

          <div className="space-y-2">
            {hasRange && (
              <div className="relative h-2 rounded-full bg-accent-soft overflow-hidden">
                <div
                  className="h-full rounded-full progress-fill bg-accent"
                  style={{ width: `${weekFillPercent}%` }}
                />
              </div>
            )}
            <p className="text-sm text-muted">
              مجموع الأسبوع: {weekTotal} سعرة
              {hasRange && ` — النطاق الأسبوعي ${weekMin}–${weekMax}`}
            </p>
            <p className="text-sm text-muted">
              المتوسط اليومي حتى الآن: {weekAverage} سعرة
            </p>
            <p className="text-xs text-muted">
              يبدأ الأسبوع من السبت ويتجدد تلقائياً — صبيحة الجمعة يظهر مجموع
              أيامه كاملة.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
