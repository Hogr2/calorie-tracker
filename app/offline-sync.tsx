"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { syncOfflineEntries } from "@/app/actions";
import { readOffline, removeOffline, useOfflineEntries } from "@/lib/offline-log";

// القاعدة رجعت: ينقل ما سُجّل على الجوال إليها، ثم يمسح ما تأكد حفظه فقط
export default function OfflineSync() {
  const router = useRouter();
  const pending = useOfflineEntries().length;
  const started = useRef(false);

  useEffect(() => {
    if (started.current || readOffline().length === 0) return;
    started.current = true;
    syncOfflineEntries(readOffline())
      .then((saved) => {
        if (saved.length === 0) return;
        removeOffline(saved);
        router.refresh();
      })
      .catch(() => {}); // تبقى على الجوال وتُعاد المحاولة عند الفتح التالي
  }, [router]);

  if (pending === 0) return null;
  return (
    <p className="text-sm text-muted text-center">
      فيه {pending} تسجيلات على جوالك، جاري نقلها…
    </p>
  );
}
