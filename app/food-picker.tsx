"use client";

import { useEffect, useRef, useState } from "react";
import { arabicIncludes } from "@/lib/arabic";

export type PickerFood = {
  id: string;
  name_ar: string;
  category: string | null;
  is_estimate: boolean;
};

// المنتقي المشترك الوحيد للأكلات (add-meal وصفوف باني الوجبات).
// مغلقاً: زر يعرض الاختيار — ليس حقل نص، فلا كيبورد يقفز على iOS.
// مفتوحاً: بحث (بلا autoFocus عمداً — تلمسه قصداً إن أرادت الكتابة)
// وقائمة مجمّعة بالتصنيفات. الترشيح في الذاكرة عبر arabicIncludes فقط.
export default function FoodPicker({
  foods,
  value,
  onChange,
  name = "food_id",
}: {
  foods: PickerFood[];
  value: string;
  onChange: (id: string) => void;
  name?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);

  // الإغلاق يمسح البحث دائماً — الفتح التالي يبدأ نظيفاً
  function close() {
    setOpen(false);
    setQuery("");
  }

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        close();
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        close();
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const selected = foods.find((f) => f.id === value);
  const visible = query.trim()
    ? foods.filter((f) => arabicIncludes(f.name_ar, query))
    : foods;

  // تجميع حسب التصنيف مع الحفاظ على ترتيب الخادم (تصنيف ثم اسم)
  const categories: { name: string; items: PickerFood[] }[] = [];
  for (const food of visible) {
    const catName = food.category ?? "أخرى";
    const last = categories[categories.length - 1];
    if (last && last.name === catName) {
      last.items.push(food);
    } else {
      categories.push({ name: catName, items: [food] });
    }
  }

  return (
    <div ref={rootRef} className="relative">
      {/* يُرسَل دائماً حتى مع قيمة فارغة: addSavedMeal يقرن food_id مع
          grams بالموضع — إخفاؤه شرطياً يفكّ التزامن ويحفظ وجبة خاطئة
          بصمت. الفارغ يرفضه التحقق الخادمي بوضوح. */}
      <input type="hidden" name={name} value={value} />
      <button
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        className="w-full h-12 min-h-11 rounded-xl border border-line bg-surface px-3 text-base text-start truncate"
      >
        {selected ? (
          selected.name_ar
        ) : (
          <span className="text-muted">اختاري أكلة…</span>
        )}
      </button>

      {open && (
        <div className="absolute z-20 mt-1 w-full rounded-xl border border-line bg-surface shadow-lg p-2 space-y-1 panel-in">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحثي…"
            className="w-full h-11 rounded-lg border border-line bg-surface px-3 text-base"
          />
          <div className="max-h-72 overflow-y-auto">
            {visible.length === 0 ? (
              <p className="text-sm text-muted px-2 py-2">لا فيه نتائج</p>
            ) : (
              categories.map((cat) => (
                <div key={cat.name}>
                  <p className="text-sm text-muted px-2 pt-2">{cat.name}</p>
                  {cat.items.map((food) => (
                    <button
                      key={food.id}
                      type="button"
                      onClick={() => {
                        onChange(food.id);
                        close();
                      }}
                      className="w-full min-h-11 px-2 py-2 text-start text-base rounded-lg"
                    >
                      {food.name_ar}
                      {food.is_estimate && (
                        <span className="text-sm text-muted"> · تقديري</span>
                      )}
                    </button>
                  ))}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
