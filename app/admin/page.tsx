import { redirect } from "next/navigation";
import { createServiceClient, hasDatabase } from "@/lib/supabase";
import { requireAuth } from "@/lib/auth";
import { addFood, unarchiveFood, deleteFood, updateSettings } from "@/app/actions";
import {
  DEFAULT_PROGRESS_STYLE,
  PROGRESS_STYLES,
  PROGRESS_STYLE_LABELS,
} from "@/lib/settings";
import CategorySelect from "@/app/admin/category-select";
import Header from "@/app/header";
import DatabaseDown from "@/app/database-down";
import FoodList, { FoodItem, PortionItem } from "@/app/admin/food-list";
import UndoChip from "@/app/admin/undo-chip";

export const dynamic = "force-dynamic";

type Food = FoodItem & { is_archived: boolean };

const inputClass =
  "h-12 rounded-xl border border-line bg-surface px-3 text-base w-full";

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ undo?: string }>;
}) {
  await requireAuth();
  if (!hasDatabase()) redirect("/");

  const { undo } = await searchParams;
  const supabase = createServiceClient();

  const [foodsRes, portionsRes, usageRes, settingsRes] = await Promise.all([
    supabase
      .from("foods")
      .select("id, name_ar, category, calories_per_100g, is_estimate, is_archived, notes")
      .order("category")
      .order("name_ar"),
    supabase.from("portions").select("id, food_id, label, grams"),
    // استعلام واحد لكل الاستخدام — لا استعلام لكل أكلة (N+1)
    supabase.from("entries").select("food_id"),
    supabase
      .from("settings")
      .select("daily_min, daily_max, progress_style")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  const error = foodsRes.error ?? portionsRes.error ?? usageRes.error;
  if (error) {
    console.error("supabase:", error.message);
    return <DatabaseDown />;
  }

  const foods = (foodsRes.data ?? []) as Food[];
  const portions = (portionsRes.data ?? []) as PortionItem[];
  const usedFoodIds = new Set(
    ((usageRes.data ?? []) as { food_id: string }[]).map((row) => row.food_id)
  );

  // النطاق مطفأ افتراضياً: بلا صف في settings تبقى الحقول فارغة
  const dailyMin = Number(settingsRes.data?.daily_min) || "";
  const dailyMax = Number(settingsRes.data?.daily_max) || "";
  const styleRaw = String(settingsRes.data?.progress_style ?? "");
  const progressStyle = (PROGRESS_STYLES as readonly string[]).includes(styleRaw)
    ? styleRaw
    : DEFAULT_PROGRESS_STYLE;

  const activeFoods = foods.filter((food) => !food.is_archived);
  const archivedFoods = foods.filter((food) => food.is_archived);
  const undoFood = undo ? foods.find((food) => food.id === undo) : undefined;

  return (
    <main className="mx-auto w-full max-w-md px-5 pb-12 pt-4 space-y-6 page-in">
      <Header current="foods" />

      <h1 className="font-bold px-1">أكلاتي</h1>

      {/* النطاق اليومي: اختياري ومحايد (CLAUDE.md §1) */}
      <section className="rounded-3xl bg-surface border border-line p-5 space-y-3">
        <h2 className="font-bold">النطاق اليومي</h2>
        <p className="text-sm text-muted">
          اختياري، ومطفأ ما دام فارغاً. امسحي الرقمين لإخفائه.
        </p>
        {/* key يعيد تركيب النموذج بعد كل حفظ: الحقول غير المُدارة (defaultValue)
            لا تلتقط القيم الجديدة بعد إعادة التصيير بدونه، فيبدو الحفظ
            وكأنه لم يحدث رغم نجاحه في قاعدة البيانات */}
        <form
          key={`${dailyMin}-${dailyMax}-${progressStyle}`}
          action={updateSettings}
          className="space-y-3"
        >
          <div className="flex gap-3">
            <label className="flex-1 space-y-1">
              <span className="text-sm text-muted">الحد الأدنى</span>
              <input
                name="daily_min"
                type="number"
                inputMode="numeric"
                min={1}
                step="any"
                defaultValue={dailyMin}
                className={inputClass}
              />
            </label>
            <label className="flex-1 space-y-1">
              <span className="text-sm text-muted">الحد الأعلى</span>
              <input
                name="daily_max"
                type="number"
                inputMode="numeric"
                min={1}
                step="any"
                defaultValue={dailyMax}
                className={inputClass}
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-sm text-muted">شكل مؤشر اليوم</span>
            <select
              name="progress_style"
              defaultValue={progressStyle}
              className={inputClass}
            >
              {PROGRESS_STYLES.map((style) => (
                <option key={style} value={style}>
                  {PROGRESS_STYLE_LABELS[style]}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className="w-full h-12 rounded-xl bg-accent text-accent-ink text-base font-medium"
          >
            حفظ
          </button>
        </form>
      </section>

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
          كل الأكلات ({activeFoods.length})
        </h2>
        <FoodList foods={activeFoods} portions={portions} />
      </section>

      {archivedFoods.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-medium text-muted px-1">
            المؤرشفة ({archivedFoods.length})
          </h2>
          {archivedFoods.map((food) => {
            const hasEntries = usedFoodIds.has(food.id);
            return (
              <div
                key={food.id}
                className="rounded-2xl border border-line px-4 py-3 flex items-center gap-3"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-muted font-medium truncate">{food.name_ar}</p>
                  <p className="text-sm text-muted">
                    {food.category ?? "بلا تصنيف"} · {food.calories_per_100g} سعرة/100غ
                  </p>
                </div>
                <form action={unarchiveFood}>
                  <input type="hidden" name="id" value={food.id} />
                  <button
                    type="submit"
                    className="min-h-11 rounded-xl border border-line px-3 text-sm shrink-0"
                  >
                    إلغاء الأرشفة
                  </button>
                </form>
                {hasEntries ? (
                  <p className="text-sm text-muted shrink-0">
                    مستخدمة في وجبات سابقة
                  </p>
                ) : (
                  <form action={deleteFood}>
                    <input type="hidden" name="id" value={food.id} />
                    <button
                      type="submit"
                      className="min-h-11 rounded-xl border border-line px-3 text-sm font-medium shrink-0"
                    >
                      حذف نهائي
                    </button>
                  </form>
                )}
              </div>
            );
          })}
        </section>
      )}

      {undoFood && (
        <UndoChip>
          <span className="text-sm">أُرشفت «{undoFood.name_ar}»</span>
          <form action={unarchiveFood}>
            <input type="hidden" name="id" value={undoFood.id} />
            <button
              type="submit"
              className="min-h-11 px-3 text-sm font-medium text-accent"
            >
              تراجع
            </button>
          </form>
        </UndoChip>
      )}
    </main>
  );
}
