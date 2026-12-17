"use client";

import { useState, type FormEvent } from "react";
import { updateSettings } from "@/app/actions";
import { PROGRESS_STYLES, PROGRESS_STYLE_LABELS } from "@/lib/settings";

const inputClass =
  "h-12 rounded-xl border border-line bg-surface px-3 text-base w-full";

// الحقول مُدارة حتى لا يضيع ما كُتب عندما يحتاج النطاق تصحيحاً
export default function RangeForm({
  dailyMin,
  dailyMax,
  progressStyle,
}: {
  dailyMin: string;
  dailyMax: string;
  progressStyle: string;
}) {
  const [min, setMin] = useState(dailyMin);
  const [max, setMax] = useState(dailyMax);
  const [style, setStyle] = useState(progressStyle);
  const [hint, setHint] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  // onSubmit لا action: ‏React يعيد ضبط القوائم بعد action فتعرض شكلاً خاطئاً
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    if (Boolean(min) !== Boolean(max)) {
      setHint("اكتبي الرقمين معاً، أو امسحيهما لإخفاء النطاق");
      return;
    }
    if (min && max && Number(min) > Number(max)) {
      setHint("الحد الأدنى لازم يكون أصغر من الأعلى");
      return;
    }
    setPending(true);
    try {
      setHint((await updateSettings(formData)) ?? "انحفظ");
    } catch {
      setHint("ما نجح الحفظ، جرّبي مرة ثانية");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-3">
      <div className="flex gap-3">
        <label className="flex-1 space-y-1">
          <span className="text-sm text-muted">الحد الأدنى</span>
          <input
            name="daily_min"
            type="number"
            inputMode="numeric"
            min={1}
            step="any"
            value={min}
            onChange={(e) => {
              setMin(e.target.value);
              setHint(null);
            }}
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
            value={max}
            onChange={(e) => {
              setMax(e.target.value);
              setHint(null);
            }}
            className={inputClass}
          />
        </label>
      </div>
      <label className="block space-y-1">
        <span className="text-sm text-muted">شكل مؤشر اليوم</span>
        <select
          name="progress_style"
          value={style}
          onChange={(e) => setStyle(e.target.value)}
          className={inputClass}
        >
          {PROGRESS_STYLES.map((item) => (
            <option key={item} value={item}>
              {PROGRESS_STYLE_LABELS[item]}
            </option>
          ))}
        </select>
      </label>
      <button
        type="submit"
        disabled={pending}
        className="w-full h-12 rounded-xl bg-accent text-accent-ink text-base font-medium disabled:opacity-60"
      >
        {pending ? "لحظة…" : "حفظ"}
      </button>
      {hint && (
        <p role="status" className="text-sm text-muted text-center">
          {hint}
        </p>
      )}
    </form>
  );
}
