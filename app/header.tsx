import Link from "next/link";

// الترويسة المشتركة الوحيدة — Server Component عمداً: لا usePathname،
// كل صفحة تعرف نفسها وتمرر current كخاصية. /day/[date] لا تمرر شيئاً
// (صفحة تفاصيل، لا قسم نشط — وهذا صحيح).
type NavKey = "home" | "foods" | "meals";

const NAV_ITEMS: { key: NavKey; href: string; label: string }[] = [
  { key: "home", href: "/", label: "الرئيسية" },
  { key: "foods", href: "/admin", label: "أكلاتي" },
  { key: "meals", href: "/meals", label: "وجباتي" },
];

export default function Header({
  current,
  homeOnly = false,
}: {
  current?: NavKey;
  homeOnly?: boolean; // وضع الجوال: الصفحات الأخرى تحتاج قاعدة بيانات
}) {
  const items = homeOnly ? NAV_ITEMS.slice(0, 1) : NAV_ITEMS;
  return (
    <header className="flex items-center justify-between gap-3">
      <nav className="flex items-center gap-2">
        {items.map((item) => {
          const active = item.key === current;
          return (
            <Link
              key={item.key}
              href={item.href}
              // معالجة التعبئة من المبدّل المقطعي في add-meal، والشكل
              // rounded-xl كبقية العناصر. لا bg-accent الداكن أبداً —
              // ذلك الأسلوب يعني «زر ينفّذ فعلاً»، والتنقل ليس فعلاً.
              className={`min-h-11 inline-flex items-center rounded-xl border px-3 text-sm transition-colors ${
                active
                  ? "border-accent bg-accent-soft text-ink"
                  : "border-line bg-surface text-muted"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
