// لا كلمة مرور هنا: تظهر فقط لمن فتح العنوان بلا الرابط الخاص
export default function PrivatePage() {
  return (
    <main className="mx-auto w-full max-w-md px-5 pt-24">
      <div className="rounded-3xl bg-surface border border-line p-6 space-y-2 text-center">
        <h1 className="text-xl font-bold">سعرات</h1>
        <p className="text-sm text-muted">
          هذا دفتر خاص. افتحيه من الرابط اللي وصلك.
        </p>
      </div>
    </main>
  );
}
