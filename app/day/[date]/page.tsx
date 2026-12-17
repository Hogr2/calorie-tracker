import { notFound, redirect } from "next/navigation";
import { createServiceClient, hasDatabase } from "@/lib/supabase";
import { requireAuth } from "@/lib/auth";
import Header from "@/app/header";
import DatabaseDown from "@/app/database-down";
import {
  riyadhDayRangeFor,
  riyadhWeekdayName,
  riyadhDayMonth,
  formatRiyadhTime,
} from "@/lib/timezone";

export const dynamic = "force-dynamic";

type Entry = {
  id: string;
  grams: number;
  calories: number;
  eaten_at: string;
  foods: { name_ar: string } | null;
};

// بطاقة ذاكرة يوم واحد: عرض فقط، بلا حذف ولا تعديل — السجل التاريخي
// يُقرأ ولا يُمس (CLAUDE.md §3.1). أرقام محايدة كالعادة.
export default async function DayPage({
  params,
}: {
  params: Promise<{ date: string }>;
}) {
  await requireAuth();
  if (!hasDatabase()) redirect("/");

  const { date } = await params;
  const range = riyadhDayRangeFor(date);
  if (!range) {
    notFound();
  }

  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("entries")
    .select("id, grams, calories, eaten_at, foods(name_ar)")
    .gte("eaten_at", range.start.toISOString())
    .lt("eaten_at", range.end.toISOString())
    .order("eaten_at", { ascending: true });

  if (error) {
    console.error("supabase:", error.message);
    return <DatabaseDown />;
  }

  const entries = (data ?? []) as unknown as Entry[];
  const total = Math.round(
    entries.reduce((sum, entry) => sum + entry.calories, 0)
  );
  const title = `${riyadhWeekdayName(range.start)} ${riyadhDayMonth(range.start)}`;

  return (
    <main className="mx-auto w-full max-w-md px-5 pb-12 pt-4 space-y-6 page-in">
      {/* صفحة تفاصيل: لا عنصر تنقل نشط فيها عمداً */}
      <Header />

      <h1 className="font-bold px-1">{title}</h1>

      <section className="rounded-3xl bg-surface border border-line px-6 py-8 text-center">
        <p className="text-sm text-muted">مجموع اليوم</p>
        <p className="mt-2 text-6xl font-bold tabular-nums leading-none">
          {total}
        </p>
        <p className="mt-2 text-sm text-muted">سعرة حرارية</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted px-1">ما أُكل في هذا اليوم</h2>
        {entries.length === 0 ? (
          <p className="text-muted text-sm px-1">لا شيء مسجّل في هذا اليوم.</p>
        ) : (
          <ul className="space-y-2">
            {entries.map((entry) => (
              <li
                key={entry.id}
                className="rounded-2xl bg-surface border border-line px-4 py-3 card-in"
              >
                <p className="font-medium truncate">
                  {entry.foods?.name_ar ?? "؟"}
                </p>
                <p className="text-sm text-muted">
                  {entry.grams}غ · {entry.calories} سعرة ·{" "}
                  {formatRiyadhTime(entry.eaten_at)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
