"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

// عدّاد تنازلي حتى منتصف الليل بتوقيت جدة (نهاية اليوم الرياضي الحالي).
// الخادم يمرر لحظة النهاية — الحساب هنا فرق زمني بحت (epoch)، فلا يتأثر
// بمنطقة المتصفح الزمنية (CLAUDE.md §3.3).
// عند الصفر: router.refresh() فيبدأ اليوم الجديد بنفسه بلا أي زر.
export default function DayCountdown({ dayEndIso }: { dayEndIso: string }) {
  const router = useRouter();
  // null قبل التركيب: النص المتحرك يُرسم في المتصفح فقط، تفادياً لفرق الترطيب
  const [label, setLabel] = useState<string | null>(null);

  useEffect(() => {
    const end = new Date(dayEndIso).getTime();
    let refreshed = false;

    const tick = () => {
      const msLeft = end - Date.now();
      if (msLeft <= 0) {
        setLabel("00:00:00");
        if (!refreshed) {
          refreshed = true;
          router.refresh(); // يجلب اليوم الجديد، ومعه dayEndIso جديدة
        }
        return;
      }
      const totalSeconds = Math.floor(msLeft / 1000);
      const hh = String(Math.floor(totalSeconds / 3600)).padStart(2, "0");
      const mm = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, "0");
      const ss = String(totalSeconds % 60).padStart(2, "0");
      setLabel(`${hh}:${mm}:${ss}`);
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [dayEndIso, router]);

  return (
    <p className="text-xs text-muted">
      يبدأ يوم جديد بعد{" "}
      <span className="tabular-nums" dir="ltr">
        {label ?? "…"}
      </span>
    </p>
  );
}
