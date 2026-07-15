import Link from "next/link";
import { createServiceClient } from "@/lib/supabase";
import { requireAuth } from "@/lib/auth";
import { riyadhDayRange, formatRiyadhTime } from "@/lib/timezone";
import { deleteEntry, logoutAction } from "@/app/actions";
import AddMeal from "@/app/add-meal";

export const dynamic = "force-dynamic";

type Entry = {
  id: string;
  grams: number;
  calories: number;
  eaten_at: string;
  foods: { name_ar: string } | null;
};

export default async function Home() {
  await requireAuth();

  const supabase = createServiceClient();
  const { start: dayStart, end: dayEnd } = riyadhDayRange();

  const [entriesRes, foodsRes, portionsRes] = await Promise.all([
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
  ]);

  const error = entriesRes.error ?? foodsRes.error ?? portionsRes.error;
  if (error) {
    return (
      <main className="mx-auto w-full max-w-md px-5 py-8">
        <p className="text-muted">تعذّر تحميل البيانات: {error.message}</p>
      </main>
    );
  }

  const entries = (entriesRes.data ?? []) as unknown as Entry[];
  const total = entries.reduce((sum, entry) => sum + entry.calories, 0);

  return (
    <main className="mx-auto w-full max-w-md px-5 pb-12 pt-4 space-y-6">
      <header className="flex items-center justify-between">
        <Link
          href="/admin"
          className="text-sm text-muted min-h-11 inline-flex items-center px-1"
        >
          إدارة الأكلات
        </Link>
        <form action={logoutAction}>
          <button
            type="submit"
            className="text-sm text-muted min-h-11 inline-flex items-center px-1"
          >
            خروج
          </button>
        </form>
      </header>

      {/* الرقم هو البطل البصري: كبير وواضح ومحايد تماماً */}
      <section className="rounded-3xl bg-surface border border-line px-6 py-8 text-center">
        <p className="text-sm text-muted">مجموع اليوم</p>
        <p className="mt-2 text-6xl font-bold tabular-nums leading-none">
          {total}
        </p>
        <p className="mt-2 text-sm text-muted">سعرة حرارية</p>
      </section>

      <AddMeal foods={foodsRes.data ?? []} portions={portionsRes.data ?? []} />

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted px-1">ما أُكل اليوم</h2>
        {entries.length === 0 ? (
          <p className="text-muted text-sm px-1">لا شيء مسجّل اليوم بعد.</p>
        ) : (
          <ul className="space-y-2">
            {entries.map((entry) => (
              <li
                key={entry.id}
                className="flex items-center gap-3 rounded-2xl bg-surface border border-line px-4 py-3"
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
    </main>
  );
}
