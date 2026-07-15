"use client";

import { useState } from "react";
import { addEntry } from "@/app/actions";
import { arabicIncludes } from "@/lib/arabic";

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

export default function AddMeal({
  foods,
  portions,
}: {
  foods: FoodOption[];
  portions: PortionOption[];
}) {
  const [foodId, setFoodId] = useState("");
  const [grams, setGrams] = useState("");
  const [query, setQuery] = useState("");
  const [hint, setHint] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const selectedFood = foods.find((f) => f.id === foodId);
  const foodPortions = portions.filter((p) => p.food_id === foodId);

  // ترشيح في الذاكرة فقط — لا استعلام قاعدة بيانات مع الكتابة أبداً.
  // الترتيب محفوظ كما جاء من الخادم (تصنيف ثم اسم).
  const results = query.trim()
    ? foods.filter((f) => arabicIncludes(f.name_ar, query))
    : [];

  // قرار مقصود (لا يتغير خلسة): تغيير نص البحث أو مسحه لا يمس الاختيار
  // الحالي إطلاقاً — الاختيار يتغير فقط بنقر نتيجة أو تغيير القائمة
  function pickResult(id: string) {
    setFoodId(id);
    setGrams("");
    setHint(null);
    setQuery(""); // يطوي النتائج ويُظهر القائمة وفيها الأكلة المختارة
  }

  // تجميع الأكلات حسب التصنيف مع الحفاظ على الترتيب القادم من الخادم
  const categories: { name: string; items: FoodOption[] }[] = [];
  for (const food of foods) {
    const name = food.category ?? "أخرى";
    const last = categories[categories.length - 1];
    if (last && last.name === name) {
      last.items.push(food);
    } else {
      categories.push({ name, items: [food] });
    }
  }

  // إعادة تعيين النموذج كوحدة واحدة: الأكلة والجرامات والتلميح معاً،
  // حتى لا تبقى أزرار الحصص وعلامة "تقديري" من الاختيار السابق
  function resetForm() {
    setFoodId("");
    setGrams("");
    setHint(null);
  }

  // الزر لا يُعطَّل بصمت أبداً: الضغط بدون اختيار يعطي تلميحاً هادئاً
  async function submit(formData: FormData) {
    if (!foodId) {
      setHint("اختاري أكلة أولاً");
      return;
    }
    const gramsNumber = Number(grams);
    if (!Number.isFinite(gramsNumber) || gramsNumber <= 0) {
      setHint("اختاري حصة أو اكتبي الجرامات");
      return;
    }

    setPending(true);
    try {
      await addEntry(formData);
      resetForm();
    } catch {
      setHint("ما نجحت الإضافة، جرّبي مرة ثانية");
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      action={submit}
      className="rounded-3xl bg-surface border border-line p-5 space-y-4"
    >
      <h2 className="font-bold">إضافة وجبة</h2>

      <div className="space-y-2">
        {/* الاختيار يُرسل من هنا دائماً: القائمة تختفي أثناء عرض نتائج
            البحث، ولو حملت الاسم بنفسها لضاع food_id من الإرسال */}
        <input type="hidden" name="food_id" value={foodId} />
        <div className="relative">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحثي عن أكلة…"
            className="w-full h-12 rounded-xl border border-line bg-surface ps-3 pe-12 text-base"
          />
          {query !== "" && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="مسح البحث"
              className="absolute end-0 top-0 h-12 w-12 inline-flex items-center justify-center text-muted"
            >
              ✕
            </button>
          )}
        </div>

        {query.trim() !== "" ? (
          results.length === 0 ? (
            <p className="text-sm text-muted px-1">لا فيه نتائج</p>
          ) : (
            <ul className="rounded-xl border border-line overflow-hidden divide-y divide-line">
              {results.map((food) => (
                <li key={food.id}>
                  <button
                    type="button"
                    onClick={() => pickResult(food.id)}
                    className="w-full min-h-11 px-3 py-2.5 text-start text-base bg-surface"
                  >
                    {food.name_ar}
                    <span className="text-sm text-muted">
                      {food.category ? ` · ${food.category}` : ""}
                      {food.is_estimate ? " · تقديري" : ""}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )
        ) : (
          <select
            value={foodId}
            onChange={(e) => {
              setFoodId(e.target.value);
              setGrams("");
              setHint(null);
            }}
            className="w-full h-12 rounded-xl border border-line bg-surface px-3 text-base"
          >
            <option value="">اختاري أكلة…</option>
            {categories.map((cat) => (
              <optgroup key={cat.name} label={cat.name}>
                {cat.items.map((food) => (
                  <option key={food.id} value={food.id}>
                    {food.name_ar}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        )}
        {selectedFood?.is_estimate && (
          <p className="text-sm text-muted">تقديري</p>
        )}
      </div>

      {foodPortions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {foodPortions.map((portion) => {
            const isActive = grams !== "" && Number(grams) === portion.grams;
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
