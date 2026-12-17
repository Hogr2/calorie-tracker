"use client";

import { useState } from "react";
import Header from "@/app/header";
import FoodPicker from "@/app/food-picker";
import { FOODS } from "@/data/foods";
import { addOffline, removeOffline, useOfflineEntries } from "@/lib/offline-log";
import { formatRiyadhTime, riyadhDayRange } from "@/lib/timezone";

const PICKER_FOODS = FOODS.map((food) => ({
  id: food.name,
  name_ar: food.name,
  category: food.category as string,
  is_estimate: food.estimate,
})).sort((a, b) => a.category.localeCompare(b.category, "ar"));

// الرئيسية عندما لا ترد القاعدة: الأكلات من data/foods.ts والحفظ على الجوال
// phoneOnly: لا توجد قاعدة أصلاً، فالحفظ على الجوال هو الوضع الطبيعي
export default function OfflineHome({
  phoneOnly = false,
}: {
  phoneOnly?: boolean;
}) {
  const all = useOfflineEntries();
  const [foodName, setFoodName] = useState("");
  const [grams, setGrams] = useState("");
  const [hint, setHint] = useState<string | null>(null);

  const { start, end } = riyadhDayRange();
  const today = all
    .filter((entry) => {
      const time = new Date(entry.eatenAt).getTime();
      return time >= start.getTime() && time < end.getTime();
    })
    .reverse();
  const total = today.reduce((sum, entry) => sum + entry.calories, 0);
  const food = FOODS.find((item) => item.name === foodName);

  function add() {
    const weight = Number(grams);
    if (!food) return setHint("اختاري أكلة أولاً");
    if (!Number.isFinite(weight) || weight <= 0) {
      return setHint("اختاري حصة أو اكتبي الجرامات");
    }
    const saved = addOffline({
      id: crypto.randomUUID(),
      food: food.name,
      grams: weight,
      calories: Math.round((weight * food.kcal) / 100),
      eatenAt: new Date().toISOString(),
    });
    if (!saved) return setHint("ما قدرنا نحفظها على الجوال");
    setFoodName("");
    setGrams("");
    setHint(null);
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pb-12 pt-4 space-y-6">
      <Header current="home" homeOnly={phoneOnly} />

      {!phoneOnly && (
        <section
          role="status"
          className="rounded-3xl bg-accent-soft border border-line p-5 space-y-1"
        >
          <p className="font-bold">قاعدة البيانات متوقفة الحين</p>
          <p className="text-sm">
            كمّلي عادي، تسجيلاتك تنحفظ على هذا الجوال وتنتقل تلقائياً لما ترجع.
            سجلك السابق ما يظهر لين ذاك الوقت.
          </p>
        </section>
      )}

      <section className="rounded-3xl bg-surface border border-line px-6 py-8 text-center">
        <p className="text-sm text-muted">
          {phoneOnly ? "مجموع اليوم" : "المسجّل على الجوال اليوم"}
        </p>
        <p className="mt-2 text-6xl font-bold tabular-nums leading-none">{total}</p>
        <p className="mt-2 text-sm text-muted">سعرة حرارية</p>
      </section>

      <section className="rounded-3xl bg-surface border border-line p-5 space-y-4">
        <h2 className="font-bold">إضافة وجبة</h2>
        <FoodPicker
          foods={PICKER_FOODS}
          value={foodName}
          onChange={(name) => {
            setFoodName(name);
            setGrams("");
            setHint(null);
          }}
        />
        {food && (
          <button
            type="button"
            onClick={() => setGrams(String(food.grams))}
            className={`min-h-11 rounded-full border px-4 text-sm ${
              Number(grams) === food.grams
                ? "border-accent bg-accent-soft"
                : "border-line bg-surface"
            }`}
          >
            {food.portion} {food.grams}غ
          </button>
        )}
        <input
          type="number"
          inputMode="decimal"
          aria-label="الجرامات"
          placeholder="الجرامات"
          min={1}
          step="any"
          value={grams}
          onChange={(e) => setGrams(e.target.value)}
          className="h-12 w-full rounded-xl border border-line bg-surface px-3 text-base"
        />
        <button
          type="button"
          onClick={add}
          className="w-full h-12 rounded-xl bg-accent text-accent-ink text-base font-medium"
        >
          إضافة
        </button>
        {hint && <p className="text-sm text-muted text-center">{hint}</p>}
      </section>

      <ul className="space-y-2">
        {today.map((entry) => (
          <li
            key={entry.id}
            className="flex items-center gap-3 rounded-2xl bg-surface border border-line px-4 py-3"
          >
            <div className="flex-1 min-w-0">
              <p className="font-medium truncate">{entry.food}</p>
              <p className="text-sm text-muted">
                {entry.grams}غ · {entry.calories} سعرة ·{" "}
                {formatRiyadhTime(entry.eatenAt)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => removeOffline([entry.id])}
              className="text-sm text-muted min-h-11 min-w-11"
            >
              حذف
            </button>
          </li>
        ))}
      </ul>

      {phoneOnly && (
        <p className="text-xs text-muted text-center">
          تسجيلاتك محفوظة على هذا الجوال فقط.
        </p>
      )}
    </main>
  );
}
