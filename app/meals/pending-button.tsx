"use client";

import { useFormStatus } from "react-dom";

// زر إرسال يعرف حالة نموذجه: يتعطل أثناء الإرسال فقط (مع «لحظة…») —
// هذا ليس التعطيل الصامت الممنوع، بل منع التسجيل المزدوج بالضغط السريع
export default function PendingButton({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className}>
      {pending ? "لحظة…" : children}
    </button>
  );
}
