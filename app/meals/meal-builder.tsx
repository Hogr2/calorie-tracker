"use client";

import { useEffect, useRef, useState } from "react";
import { addSavedMeal, updateSavedMeal } from "@/app/actions";
import FoodPicker from "@/app/food-picker";

type FoodOption = {
  id: string;
  name_ar: string;
  category: string | null;
  calories_per_100g: number;
  is_estimate: boolean;
};

export type EditableMeal = {
  id: string;
  name_ar: string;
  items: { food_id: string; grams: number }[];
};

type Row = { key: number; foodId: string; grams: string };

const inputClass =
  "h-12 rounded-xl border border-line bg-surface px-3 text-base w-full";

// يُعاد تركيب هذا المكوّن عند كل تبديل وجبة (key في MealsManager)، فتُقرأ
// props طازجة في كل دخول — نفس علاج «الحالة القديمة» في admin/food-list.tsx
export default function MealBuilder({
  foods,
  editMeal,
  onDirtyChange,
  onDone,
  onCancel,
}: {
  foods: FoodOption[];
  editMeal: EditableMeal | null;
  onDirtyChange: (dirty: boolean) => void;
  onDone: () => void;
  onCancel: () => void;
}) {
  const initialRows: Row[] = editMeal
    ? editMeal.items.map((item, i) => ({
        key: i,
        foodId: item.food_id,
        grams: String(item.grams),
      }))
    : [{ key: 0, foodId: "", grams: "" }];

  const [name, setName] = useState(editMeal?.name_ar ?? "");
  const [rows, setRows] = useState<Row[]>(initialRows);
  const [hint, setHint] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const nextKey = useRef(initialRows.length);
  // حارس متزامن ضد الضغط المتكرر — نفس درس add-meal
  const submittingRef = useRef(false);

  // «تعديلات غير محفوظة» = مقارنة القيم الحية بالقيم الأصلية مباشرة
  const rowsSignature = (rs: Row[]) =>
    JSON.stringify(rs.map((r) => [r.foodId, r.grams]));
  const initialSignature = useRef(rowsSignature(initialRows));
  const dirty =
    name !== (editMeal?.name_ar ?? "") ||
    rowsSignature(rows) !== initialSignature.current;

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  const foodById = new Map(foods.map((food) => [food.id, food]));

  // المجموع الحي: يُحسب من قائمة الأكلات المحمّلة، صف مكتمل فقط
  const total = Math.round(
    rows.reduce((sum, row) => {
      const food = foodById.get(row.foodId);
      const grams = Number(row.grams);
      if (!food || !Number.isFinite(grams) || grams <= 0) return sum;
      return sum + (grams * food.calories_per_100g) / 100;
    }, 0)
  );
  // وجبة فيها مكوّن مقدَّر هي وجبة مقدَّرة — الصدق مع الأرقام (CLAUDE.md §4)
  const anyEstimate = rows.some((row) => foodById.get(row.foodId)?.is_estimate);

  function updateRow(key: number, patch: Partial<Row>) {
    setRows((r) => r.map((row) => (row.key === key ? { ...row, ...patch } : row)));
    setHint(null);
  }

  function addRow() {
    setRows((r) => [...r, { key: nextKey.current++, foodId: "", grams: "" }]);
    setHint(null);
  }

  function removeRow(key: number) {
    setRows((r) => {
      const remaining = r.filter((row) => row.key !== key);
      // يبقى صف واحد فارغ على الأقل حتى لا يختفي النموذج
      return remaining.length > 0
        ? remaining
        : [{ key: nextKey.current++, foodId: "", grams: "" }];
    });
    setHint(null);
  }

  // إعادة تعيين النموذج كوحدة واحدة بعد حفظ وجبة جديدة
  function resetForm() {
    setName("");
    setRows([{ key: nextKey.current++, foodId: "", grams: "" }]);
    setHint(null);
  }

  // الزر لا يُعطَّل بصمت: الضغط مع نقص يعطي تلميحاً هادئاً
  async function submit(formData: FormData) {
    if (submittingRef.current) {
      return;
    }
    if (!name.trim()) {
      setHint("سمّي الوجبة أولاً");
      return;
    }
    const complete = rows.filter((row) => row.foodId && Number(row.grams) > 0);
    if (complete.length === 0) {
      setHint("أضيفي مكوّناً واحداً على الأقل");
      return;
    }
    if (complete.length !== rows.length) {
      setHint("أكملي كل مكوّن: أكلة وجرامات");
      return;
    }

    submittingRef.current = true;
    setPending(true);
    try {
      if (editMeal) {
        await updateSavedMeal(formData);
        // الخروج لوضع وجبة جديدة: يفكّك النموذج ويقرأ البيانات الطازجة
        onDone();
      } else {
        await addSavedMeal(formData);
        resetForm();
      }
    } catch {
      setHint("ما نجح الحفظ، جرّبي مرة ثانية");
    } finally {
      submittingRef.current = false;
      setPending(false);
    }
  }

  return (
    <form
      action={submit}
      // card-in تعمل عند كل إعادة تركيب (key في المدير) — دخول التعديل
      // والرجوع لوجبة جديدة كلاهما يدخل بالحركة الهادئة نفسها
      className="rounded-3xl bg-surface border border-line p-5 space-y-4 card-in"
    >
      {/* العنوان يفرّق بوضوح: الحفظ سيحدّث وجبة قائمة أم ينشئ جديدة؟ */}
      <h2 className="font-bold">
        {editMeal ? `تعديل: ${editMeal.name_ar}` : "وجبة جديدة"}
      </h2>

      {editMeal && <input type="hidden" name="id" value={editMeal.id} />}

      <label className="block space-y-1">
        <span className="text-sm text-muted">اسم الوجبة</span>
        <input
          name="name_ar"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setHint(null);
          }}
          placeholder="فطور الصباح"
          className={inputClass}
        />
      </label>

      <div className="space-y-2">
        {rows.map((row) => (
          // الصف المضاف حديثاً وحده يدخل بالحركة — القديمة ثابتة بمفاتيحها
          <div key={row.key} className="flex items-center gap-2 card-in">
            <div className="flex-1 min-w-0">
              <FoodPicker
                foods={foods}
                value={row.foodId}
                onChange={(id) => updateRow(row.key, { foodId: id })}
              />
            </div>
            <input
              name="grams"
              type="number"
              inputMode="decimal"
              min={1}
              step="any"
              value={row.grams}
              onChange={(e) => updateRow(row.key, { grams: e.target.value })}
              placeholder="غ"
              className="h-12 w-20 rounded-xl border border-line bg-surface px-2 text-base text-center shrink-0"
            />
            <button
              type="button"
              onClick={() => removeRow(row.key)}
              className="text-sm text-muted min-h-11 px-1 shrink-0"
            >
              إزالة
            </button>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={addRow}
        className="min-h-11 rounded-full border border-line bg-surface px-4 text-sm"
      >
        أضيفي مكوّناً
      </button>

      <p className="text-sm text-muted">
        المجموع: {total} سعرة
        {anyEstimate && <span> · تقديري</span>}
      </p>

      <div className="flex gap-2">
        {editMeal && (
          <button
            type="button"
            onClick={onCancel}
            className="min-h-11 rounded-xl border border-line px-4 text-sm"
          >
            إلغاء
          </button>
        )}
        <button
          type="submit"
          disabled={pending}
          className="flex-1 h-12 rounded-xl bg-accent text-accent-ink text-base font-medium disabled:opacity-60"
        >
          {pending ? "لحظة…" : editMeal ? "تحديث الوجبة" : "احفظي الوجبة"}
        </button>
      </div>

      {hint && <p className="text-sm text-muted text-center">{hint}</p>}
    </form>
  );
}
