"use client";

import { useEffect, useState } from "react";

// شريحة «تراجع» هادئة غير معيقة: تظهر بعد الأرشفة وتختفي وحدها
// بعد ثوانٍ. محتواها (النص ونموذج التراجع) يأتي من الخادم كـ children.
export default function UndoChip({ children }: { children: React.ReactNode }) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 7000);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div className="fixed bottom-5 inset-x-0 z-10 flex justify-center px-5 pointer-events-none">
      <div className="pointer-events-auto flex items-center gap-2 rounded-full bg-surface border border-line shadow-sm ps-4 pe-2 py-1">
        {children}
      </div>
    </div>
  );
}
