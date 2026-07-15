"use client";

import { useEffect, useRef, useState } from "react";
import {
  archiveFood,
  updateFood,
  addPortion,
  deletePortion,
} from "@/app/actions";
import CategorySelect from "@/app/admin/category-select";
import { arabicIncludes } from "@/lib/arabic";

export type FoodItem = {
  id: string;
  name_ar: string;
  category: string | null;
  calories_per_100g: number;
  is_estimate: boolean;
  notes: string | null;
};

export type PortionItem = {
  id: string;
  food_id: string;
  label: string;
  grams: number;
};

const inputClass =
  "h-12 rounded-xl border border-line bg-surface px-3 text-base w-full";
const quietButton =
  "min-h-11 rounded-xl border border-line px-3 text-sm inline-flex items-center";

// نموذج التعديل يُركَّب فقط أثناء التعديل ويُفكَّك عند الخروج، لذا تُقرأ
// props الطازجة عند كل دخول — هذا هو علاج فخ «الحالة القديمة بعد الحفظ»:
// لا حالة تعيش أطول من جلسة التعديل نفسها.
function EditForm({
  food,
  onDirtyChange,
  onDone,
  onCancel,
}: {
  food: FoodItem;
  onDirtyChange: (dirty: boolean) => void;
  onDone: () => void;
  onCancel: () => void;
}) {
  // حقول مضبوطة (controlled) بالكامل — لا خلط مع defaultValue
  const [name, setName] = useState(food.name_ar);
  const [category, setCategory] = useState(food.category ?? "");
  const [calories, setCalories] = useState(String(food.calories_per_100g));
  const [notes, setNotes] = useState(food.notes ?? "");
  const [isEstimate, setIsEstimate] = useState(food.is_estimate);
  const [saving, setSaving] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const firstFieldRef = useRef<HTMLInputElement>(null);

  // «تعديلات غير محفوظة» = مقارنة القيم الحية بـ props الأصلية مباشرة،
  // لا بنسخة منفصلة قد تنجرف
  const dirty =
    name !== food.name_ar ||
    category !== (food.category ?? "") ||
    calories !== String(food.calories_per_100g) ||
    notes !== (food.notes ?? "") ||
    isEstimate !== food.is_estimate;

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  useEffect(() => {
    // تركيز بلا تمرير مفاجئ للصفحة على الجوال
    firstFieldRef.current?.focus({ preventScroll: true });
  }, []);

  async function save(formData: FormData) {
    setSaving(true);
    try {
      await updateFood(formData);
      // الخروج لوضع العرض: العرض يقرأ props الطازجة القادمة بعد revalidate
      onDone();
    } catch {
      setHint("ما نجح الحفظ، جرّبي مرة ثانية");
      setSaving(false);
    }
  }

  return (
    <form action={save} className="space-y-3">
      <input type="hidden" name="id" value={food.id} />
      <input
        ref={firstFieldRef}
        name="name_ar"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
        className={inputClass}
      />
      <div className="flex gap-3">
        <CategorySelect value={category} onChange={setCategory} />
        <input
          name="calories_per_100g"
          type="number"
          inputMode="decimal"
          min={0}
          step="any"
          value={calories}
          onChange={(e) => setCalories(e.target.value)}
          required
          className={inputClass}
        />
      </div>
      <input
        name="notes"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="ملاحظات (اختياري)"
        className={inputClass}
      />
      <div className="flex items-center justify-between gap-3">
        <label className="flex items-center gap-3 text-sm min-h-11">
          <input
            type="checkbox"
            name="is_estimate"
            checked={isEstimate}
            onChange={(e) => setIsEstimate(e.target.checked)}
            className="size-5 accent-accent"
          />
          تقديري
        </label>
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className={quietButton}>
            إلغاء
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-11 rounded-xl bg-accent text-accent-ink px-4 text-sm font-medium disabled:opacity-60"
          >
            {saving ? "لحظة…" : "حفظ"}
          </button>
        </div>
      </div>
      {hint && <p className="text-sm text-muted">{hint}</p>}
    </form>
  );
}

export default function FoodList({
  foods,
  portions,
}: {
  foods: FoodItem[];
  portions: PortionItem[];
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  // طلب فتح بطاقة أخرى بينما الحالية فيها تعديلات غير محفوظة
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const dirtyRef = useRef(false);

  // ترشيح في الذاكرة فقط — لا استعلامات مع الكتابة. البطاقة المفتوحة
  // للتعديل تبقى ظاهرة دائماً حتى لا يفكّكها الترشيح ويضيع تعديل غير محفوظ
  const visibleFoods = query.trim()
    ? foods.filter(
        (f) => f.id === editingId || arabicIncludes(f.name_ar, query)
      )
    : foods;

  function requestEdit(id: string) {
    if (editingId && editingId !== id && dirtyRef.current) {
      setPendingId(id); // لا نرمي تعديلات مفتوحة بصمت
      return;
    }
    dirtyRef.current = false;
    setPendingId(null);
    setEditingId(id);
  }

  function closeEdit() {
    dirtyRef.current = false;
    setPendingId(null);
    setEditingId(null);
  }

  function discardAndSwitch() {
    const next = pendingId;
    dirtyRef.current = false;
    setPendingId(null);
    setEditingId(next);
  }

  return (
    <div className="space-y-4">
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

      {visibleFoods.length === 0 && (
        <p className="text-sm text-muted px-1">لا فيه نتائج</p>
      )}

      {visibleFoods.map((food) => {
        const foodPortions = portions.filter((p) => p.food_id === food.id);
        const editing = editingId === food.id;

        return (
          <div
            key={food.id}
            className={`rounded-3xl border border-line p-5 space-y-4 ${
              editing ? "bg-accent-soft/50" : "bg-surface"
            }`}
          >
            {editing ? (
              <>
                {pendingId && (
                  <div className="rounded-xl border border-line bg-surface px-4 py-3 space-y-2">
                    <p className="text-sm">
                      فيه تعديلات غير محفوظة في هذه البطاقة.
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setPendingId(null)}
                        className={quietButton}
                      >
                        البقاء هنا
                      </button>
                      <button
                        type="button"
                        onClick={discardAndSwitch}
                        className={`${quietButton} text-muted`}
                      >
                        المتابعة بدون حفظ
                      </button>
                    </div>
                  </div>
                )}

                <EditForm
                  food={food}
                  onDirtyChange={(d) => {
                    dirtyRef.current = d;
                  }}
                  onDone={closeEdit}
                  onCancel={closeEdit}
                />

                {/* الحصص قابلة للتعديل في وضع التعديل فقط —
                    نماذج مستقلة (لا يصح تداخل النماذج في HTML) */}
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
                    <button type="submit" className={`${quietButton} shrink-0`}>
                      إضافة حصة
                    </button>
                  </form>
                </div>
              </>
            ) : (
              /* وضع العرض: صف هادئ للقراءة فقط — لا حقول كتابة إطلاقاً */
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <p className="font-medium">
                    {food.name_ar}
                    {food.is_estimate && (
                      <span className="text-sm text-muted"> · تقديري</span>
                    )}
                  </p>
                  <p className="text-sm text-muted mt-0.5">
                    {food.calories_per_100g} سعرة/100غ
                    {food.category ? ` · ${food.category}` : ""}
                  </p>
                  {foodPortions.length > 0 && (
                    <p className="text-sm text-muted mt-1">
                      {foodPortions
                        .map((p) => `${p.label} ${p.grams}غ`)
                        .join(" · ")}
                    </p>
                  )}
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => requestEdit(food.id)}
                    className={quietButton}
                  >
                    تعديل
                  </button>
                  <form action={archiveFood}>
                    <input type="hidden" name="id" value={food.id} />
                    {/* بلون النص الأساسي لا الرمادي الباهت — مقروء وهادئ */}
                    <button type="submit" className={quietButton}>
                      أرشفة
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
