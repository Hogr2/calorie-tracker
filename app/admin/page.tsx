import Link from "next/link";
import { createServiceClient } from "@/lib/supabase";
import { requireAuth } from "@/lib/auth";
import { FOOD_CATEGORIES } from "@/lib/categories";
import {
  addFood,
  updateFood,
  addPortion,
  deletePortion,
} from "@/app/actions";

export const dynamic = "force-dynamic";

type Food = {
  id: string;
  name_ar: string;
  category: string | null;
  calories_per_100g: number;
  is_estimate: boolean;
  notes: string | null;
};

type Portion = {
  id: string;
  food_id: string;
  label: string;
  grams: number;
};

const inputClass =
  "h-12 rounded-xl border border-line bg-surface px-3 text-base w-full";

function CategorySelect({ defaultValue }: { defaultValue?: string }) {
  return (
    <select name="category" defaultValue={defaultValue ?? ""} required className={inputClass}>
      <option value="" disabled>
        التصنيف…
      </option>
      {FOOD_CATEGORIES.map((category) => (
        <option key={category} value={category}>
          {category}
        </option>
      ))}
    </select>
  );
}

export default async function AdminPage() {
  await requireAuth();

  const supabase = createServiceClient();

  const [foodsRes, portionsRes] = await Promise.all([
    supabase
      .from("foods")
      .select("id, name_ar, category, calories_per_100g, is_estimate, notes")
      .order("category")
      .order("name_ar"),
    supabase.from("portions").select("id, food_id, label, grams"),
  ]);

  const error = foodsRes.error ?? portionsRes.error;
  if (error) {
    return (
      <main className="mx-auto w-full max-w-md px-5 py-8">
        <p className="text-muted">تعذّر تحميل البيانات: {error.message}</p>
      </main>
    );
  }

  const foods = (foodsRes.data ?? []) as Food[];
  const portions = (portionsRes.data ?? []) as Portion[];

  return (
    <main className="mx-auto w-full max-w-md px-5 pb-12 pt-4 space-y-6">
      <header className="flex items-center justify-between">
        <h1 className="font-bold">إدارة الأكلات</h1>
        <Link
          href="/"
          className="text-sm text-muted min-h-11 inline-flex items-center px-1"
        >
          الرئيسية
        </Link>
      </header>

      <section className="rounded-3xl bg-surface border border-line p-5 space-y-3">
        <h2 className="font-bold">إضافة أكلة جديدة</h2>
        <form action={addFood} className="space-y-3">
          <input
            name="name_ar"
            placeholder="الاسم بالعربية"
            required
            className={inputClass}
          />
          <div className="flex gap-3">
            <CategorySelect />
            <input
              name="calories_per_100g"
              type="number"
              inputMode="decimal"
              min={0}
              step="any"
              placeholder="سعرات/100غ"
              required
              className={inputClass}
            />
          </div>
          <input name="notes" placeholder="ملاحظات (اختياري)" className={inputClass} />
          <label className="flex items-center gap-3 text-sm min-h-11">
            <input type="checkbox" name="is_estimate" className="size-5 accent-accent" />
            السعرات تقديرية
          </label>
          <button
            type="submit"
            className="w-full h-12 rounded-xl bg-accent text-accent-ink text-base font-medium"
          >
            إضافة
          </button>
        </form>
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-medium text-muted px-1">
          كل الأكلات ({foods.length})
        </h2>
        {foods.map((food) => {
          const foodPortions = portions.filter((p) => p.food_id === food.id);
          return (
            <div
              key={food.id}
              className="rounded-3xl bg-surface border border-line p-5 space-y-4"
            >
              <form action={updateFood} className="space-y-3">
                <input type="hidden" name="id" value={food.id} />
                <input
                  name="name_ar"
                  defaultValue={food.name_ar}
                  required
                  className={inputClass}
                />
                <div className="flex gap-3">
                  <CategorySelect defaultValue={food.category ?? ""} />
                  <input
                    name="calories_per_100g"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="any"
                    defaultValue={food.calories_per_100g}
                    required
                    className={inputClass}
                  />
                </div>
                <input
                  name="notes"
                  defaultValue={food.notes ?? ""}
                  placeholder="ملاحظات (اختياري)"
                  className={inputClass}
                />
                <div className="flex items-center justify-between gap-3">
                  <label className="flex items-center gap-3 text-sm min-h-11">
                    <input
                      type="checkbox"
                      name="is_estimate"
                      defaultChecked={food.is_estimate}
                      className="size-5 accent-accent"
                    />
                    تقديري
                  </label>
                  <button
                    type="submit"
                    className="min-h-11 rounded-xl border border-line px-4 text-sm"
                  >
                    حفظ
                  </button>
                </div>
              </form>

              <div className="border-t border-line pt-4 space-y-3">
                <h3 className="text-sm font-medium text-muted">الحصص</h3>
                {foodPortions.length === 0 && (
                  <p className="text-sm text-muted">لا حصص بعد.</p>
                )}
                <ul className="space-y-2">
                  {foodPortions.map((portion) => (
                    <li key={portion.id} className="flex items-center gap-3">
                      <span className="flex-1 text-sm">
                        {portion.label} — {portion.grams}غ
                      </span>
                      <form action={deletePortion}>
                        <input type="hidden" name="id" value={portion.id} />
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
                <form action={addPortion} className="flex gap-2 items-center">
                  <input type="hidden" name="food_id" value={food.id} />
                  <input
                    name="label"
                    placeholder="اسم الحصة"
                    required
                    className="h-12 rounded-xl border border-line bg-surface px-3 text-base flex-1 min-w-0"
                  />
                  <input
                    name="grams"
                    type="number"
                    inputMode="decimal"
                    min={1}
                    step="any"
                    placeholder="جرام"
                    required
                    className="h-12 rounded-xl border border-line bg-surface px-3 text-base w-24"
                  />
                  <button
                    type="submit"
                    className="min-h-11 rounded-xl border border-line px-3 text-sm shrink-0"
                  >
                    إضافة
                  </button>
                </form>
              </div>
            </div>
          );
        })}
      </section>
    </main>
  );
}
