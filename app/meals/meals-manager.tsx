"use client";

import { useRef, useState } from "react";
import { deleteSavedMeal, logSavedMeal } from "@/app/actions";
import MealBuilder from "@/app/meals/meal-builder";
import PendingButton from "@/app/meals/pending-button";

type FoodOption = {
  id: string;
  name_ar: string;
  category: string | null;
  calories_per_100g: number;
  is_estimate: boolean;
};

export type SavedMealData = {
  id: string;
  name_ar: string;
  saved_meal_items: {
    id: string;
    food_id: string;
    grams: number;
    foods: {
      name_ar: string;
      calories_per_100g: number;
      is_estimate: boolean;
    } | null;
  }[];
};

const quietButton =
  "min-h-11 rounded-xl border border-line px-3 text-sm inline-flex items-center";

// يملك حالة التعديل: الباني فوق والبطاقات تحت، وزر «تعديل» في بطاقة
// يجب أن يصل للباني. حارس العمل غير المحفوظ بنمط admin/food-list.tsx
// نفسه: dirtyRef + طلب معلّق مع خيار تجاهل صريح — لا رمي تعديلات بصمت.
export default function MealsManager({
  meals,
  foods,
}: {
  meals: SavedMealData[];
  foods: FoodOption[];
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const dirtyRef = useRef(false);
  const builderRef = useRef<HTMLDivElement>(null);

  const editingMeal = meals.find((meal) => meal.id === editingId) ?? null;

  function activate(id: string | null) {
    dirtyRef.current = false;
    setPendingId(null);
    setEditingId(id);
    if (id) {
      // الباني فوق القائمة — بدون تمرير، النقر في أسفل الصفحة يبدو بلا أثر
      requestAnimationFrame(() => {
        builderRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }

  function requestEdit(id: string) {
    // يشمل حالتي: بناء وجبة جديدة لم تُحفظ، وتعديل وجبة أخرى لم يُحفظ
    if (dirtyRef.current && id !== editingId) {
      setPendingId(id);
      return;
    }
    activate(id);
  }

  function closeEdit() {
    dirtyRef.current = false;
    setPendingId(null);
    setEditingId(null);
  }

  return (
    <div className="space-y-6">
      <div ref={builderRef}>
        <MealBuilder
          // إعادة تركيب عند كل تبديل: props طازجة، لا حالة قديمة عالقة
          key={editingId ?? "new"}
          foods={foods}
          editMeal={
            editingMeal
              ? {
                  id: editingMeal.id,
                  name_ar: editingMeal.name_ar,
                  items: editingMeal.saved_meal_items.map((item) => ({
                    food_id: item.food_id,
                    grams: item.grams,
                  })),
                }
              : null
          }
          onDirtyChange={(dirty) => {
            dirtyRef.current = dirty;
          }}
          onDone={closeEdit}
          onCancel={closeEdit}
        />
      </div>

      <section className="space-y-3">
        {meals.length === 0 ? (
          <p className="text-muted text-sm px-1">ما فيه وجبات محفوظة بعد.</p>
        ) : (
          meals.map((meal) => {
            // المجموع يُحسب وقت القراءة من قيم foods الحالية — لا مجموع
            // مخزّن، فتصحيحات المستخدمة تنعكس تلقائياً
            const total = Math.round(
              meal.saved_meal_items.reduce(
                (sum, item) =>
                  sum + (item.grams * (item.foods?.calories_per_100g ?? 0)) / 100,
                0
              )
            );
            const anyEstimate = meal.saved_meal_items.some(
              (item) => item.foods?.is_estimate
            );
            const ingredientsLine = meal.saved_meal_items
              .map((item) => `${item.foods?.name_ar ?? "؟"} ${item.grams}غ`)
              .join(" · ");
            return (
              <div
                key={meal.id}
                className={`rounded-2xl border border-line px-4 py-3 space-y-3 card-in transition-colors ${
                  editingId === meal.id ? "bg-accent-soft/50" : "bg-surface"
                }`}
              >
                {pendingId === meal.id && (
                  <div className="rounded-xl border border-line bg-surface px-4 py-3 space-y-2 card-in">
                    <p className="text-sm">
                      فيه تعديلات غير محفوظة في الوجبة الحالية.
                    </p>
                    <div className="flex gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setPendingId(null)}
                        className={quietButton}
                      >
                        البقاء هنا
                      </button>
                      <button
                        type="button"
                        onClick={() => activate(meal.id)}
                        className={`${quietButton} text-muted`}
                      >
                        تجاهليها وافتحي الثانية
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{meal.name_ar}</p>
                    <p className="text-sm text-muted">{ingredientsLine}</p>
                    <p className="text-sm text-muted">
                      المجموع: {total} سعرة
                      {anyEstimate && <span> · تقديري</span>}
                    </p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => requestEdit(meal.id)}
                      className={quietButton}
                    >
                      تعديل
                    </button>
                    <form action={deleteSavedMeal}>
                      <input type="hidden" name="id" value={meal.id} />
                      <PendingButton className={`${quietButton} text-muted`}>
                        حذف
                      </PendingButton>
                    </form>
                  </div>
                </div>

                <form action={logSavedMeal}>
                  <input type="hidden" name="saved_meal_id" value={meal.id} />
                  <PendingButton className="w-full h-11 rounded-xl bg-accent text-accent-ink text-sm font-medium disabled:opacity-60">
                    سجّليها الآن
                  </PendingButton>
                </form>
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}
