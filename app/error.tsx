"use client";

// بديل صفحة الخطأ السوداء الافتراضية لأي عطل غير متوقع
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto w-full max-w-md px-5 pt-24">
      <div className="rounded-3xl bg-surface border border-line p-6 space-y-4 text-center">
        <p className="font-bold">ما ضبطت هالمرة</p>
        <p className="text-sm text-muted">سجلك محفوظ، جرّبي مرة ثانية.</p>
        <button
          type="button"
          onClick={reset}
          className="w-full h-12 rounded-xl bg-accent text-accent-ink text-base font-medium"
        >
          رجوع
        </button>
      </div>
    </main>
  );
}
