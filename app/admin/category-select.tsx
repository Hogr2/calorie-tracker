import { FOOD_CATEGORIES } from "@/lib/categories";

// مكوّن مشترك بلا توجيهات: يُستخدم من صفحة الخادم (نموذج الإضافة)
// ومن مكوّن العميل (نموذج التعديل) معاً
export default function CategorySelect({
  defaultValue,
  value,
  onChange,
}: {
  defaultValue?: string;
  value?: string;
  onChange?: (value: string) => void;
}) {
  const controlled = onChange !== undefined;
  return (
    <select
      name="category"
      required
      className="h-12 rounded-xl border border-line bg-surface px-3 text-base w-full"
      {...(controlled
        ? { value, onChange: (e) => onChange(e.target.value) }
        : { defaultValue: defaultValue ?? "" })}
    >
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
