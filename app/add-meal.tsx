"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addEntry, logSavedMeal } from "@/app/actions";
import FoodPicker from "@/app/food-picker";

type FoodOption = {
  id: string;
  name_ar: string;
  category: string | null;
  is_estimate: boolean;
};

type PortionOption = {
  food_id: string;
  label: string;
  grams: number;
};

type SavedMealOption = {
  id: string;
  name_ar: string;
  total: number;
  is_estimate: boolean;
};

export default function AddMeal({
  foods,
  portions,
  savedMeals,
}: {
  foods: FoodOption[];
  portions: PortionOption[];
  savedMeals: SavedMealOption[];
}) {
  const router = useRouter();
  // مبدّل ثنائي: أكلة مفردة (المسار الأصلي) أو وجبة محفوظة بضغطة واحدة
  const [mode, setMode] = useState<"single" | "saved">("single");
  const [foodId, setFoodId] = useState("");
  const [grams, setGrams] = useState("");
  const [savedMealId, setSavedMealId] = useState("");
  const [hint, setHint] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // حارس متزامن ضد الضغط المتكرر السريع: setState غير فوري، فالضغطات
  // المتتالية قبل إعادة التصيير كانت تسجّل الوجبة أكثر من مرة
  const submittingRef = useRef(false);

  const selectedFood = foods.find((f) => f.id === foodId);
  const foodPortions = portions.filter((p) => p.food_id === foodId);
  const selectedSavedMeal = savedMeals.find((m) => m.id === savedMealId);

  // إعادة تعيين النموذج كوحدة واحدة: الأكلة والجرامات والوجبة المحفوظة
  // والتلميح معاً — لا حالة عالقة من الاختيار السابق (CLAUDE.md §6)
  function resetForm() {
    setFoodId("");
    setGrams("");
    setSavedMealId("");
    setHint(null);
  }

  // تبديل الوضع يعيد التعيين نظيفاً أيضاً — حتى لا تبقى حصص أو علامة
  // «تقديري» من الوضع الآخر على الشاشة
  function switchMode(next: "single" | "saved") {
    if (next === mode) return;
    setMode(next);
    resetForm();
  }

  // الزر لا يُعطَّل بصمت أبداً: الضغط بدون اختيار يعطي تلميحاً هادئاً
  async function submit(formData: FormData) {
    if (submittingRef.current) {
      return; // إرسال جارٍ فعلاً — تجاهل أي ضغطة إضافية
    }

    if (mode === "saved") {
      if (!savedMealId) {
        setHint("اختاري وجبة أولاً");
        return;
      }
      submittingRef.current = true;
      setPending(true);
      try {
        await logSavedMeal(formData);
        resetForm();
      } catch {
        setHint("ما نجحت الإضافة، جرّبي مرة ثانية");
        router.refresh(); // لو القاعدة توقفت يظهر وضع الجوال
      } finally {
        submittingRef.current = false;
        setPending(false);
      }
      return;
    }

    if (!foodId) {
      setHint("اختاري أكلة أولاً");
      return;
    }
    const gramsNumber = Number(grams);
    if (!Number.isFinite(gramsNumber) || gramsNumber <= 0) {
      setHint("اختاري حصة أو اكتبي الجرامات");
      return;
    }

    submittingRef.current = true;
    setPending(true);
    try {
      await addEntry(formData);
      resetForm();
    } catch {
      setHint("ما نجحت الإضافة، جرّبي مرة ثانية");
      router.refresh(); // لو القاعدة توقفت يظهر وضع الجوال
    } finally {
      submittingRef.current = false;
      setPending(false);
    }
  }

  const modePillClass = (active: boolean) =>
    `min-h-11 flex-1 rounded-full border px-4 text-sm transition-colors ${
      active ? "border-accent bg-accent-soft text-ink" : "border-line bg-surface"
    }`;

  return (
    <form
      action={submit}
      className="rounded-3xl bg-surface border border-line p-5 space-y-4"
    >
      <h2 className="font-bold">إضافة وجبة</h2>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => switchMode("single")}
          className={modePillClass(mode === "single")}
        >
          أكلة مفردة
        </button>
        <button
          type="button"
          onClick={() => switchMode("saved")}
          className={modePillClass(mode === "saved")}
        >
          وجبة محفوظة
        </button>
      </div>

      {mode === "saved" ? (
        savedMeals.length === 0 ? (
          <p className="text-sm text-muted px-1">
            ما فيه وجبات محفوظة بعد.{" "}
            <Link href="/meals" className="text-accent">
              احفظي وجبة من صفحة وجباتي
            </Link>
          </p>
        ) : (
          <div className="space-y-2">
            {/* المقادير ثابتة في الوجبة المحفوظة — لا حقل جرامات هنا */}
            <input type="hidden" name="saved_meal_id" value={savedMealId} />
            <select
              value={savedMealId}
              onChange={(e) => {
                setSavedMealId(e.target.value);
                setHint(null);
              }}
              className="w-full h-12 rounded-xl border border-line bg-surface px-3 text-base"
            >
              <option value="">اختاري وجبة…</option>
              {savedMeals.map((meal) => (
                <option key={meal.id} value={meal.id}>
                  {meal.name_ar}
                </option>
              ))}
            </select>
            {selectedSavedMeal && (
              <p className="text-sm text-muted">
                المجموع: {selectedSavedMeal.total} سعرة
                {selectedSavedMeal.is_estimate && <span> · تقديري</span>}
              </p>
            )}
          </div>
        )
      ) : (
        <>
          <div className="space-y-2">
            {/* المنتقي المشترك يرسل food_id عبر حقله المخفي الدائم —
                لا حقل مخفٍ ثانٍ هنا وإلا تكرّرت القيمة في FormData */}
            <FoodPicker
              foods={foods}
              value={foodId}
              onChange={(id) => {
                setFoodId(id);
                setGrams("");
                setHint(null);
              }}
            />
            {selectedFood?.is_estimate && (
              <p className="text-sm text-muted">تقديري</p>
            )}
          </div>

          {foodPortions.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {foodPortions.map((portion) => {
                const isActive =
                  grams !== "" && Number(grams) === portion.grams;
                return (
                  <button
                    key={`${portion.label}-${portion.grams}`}
                    type="button"
                    onClick={() => {
                      setGrams(String(portion.grams));
                      setHint(null);
                    }}
                    className={`min-h-11 rounded-full border px-4 text-sm transition-colors ${
                      isActive
                        ? "border-accent bg-accent-soft text-ink"
                        : "border-line bg-surface"
                    }`}
                  >
                    {portion.label} {portion.grams}غ
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center gap-3">
            <input
              type="number"
              name="grams"
              inputMode="decimal"
              value={grams}
              onChange={(e) => {
                setGrams(e.target.value);
                setHint(null);
              }}
              placeholder="الجرامات"
              min={1}
              step="any"
              className="h-12 w-full rounded-xl border border-line bg-surface px-3 text-base"
            />
            <span className="text-sm text-muted shrink-0">جرام</span>
          </div>
        </>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full h-12 rounded-xl bg-accent text-accent-ink text-base font-medium disabled:opacity-60"
      >
        {pending ? "لحظة…" : "إضافة"}
      </button>

      {hint && <p className="text-sm text-muted text-center">{hint}</p>}
    </form>
  );
}
