import Link from "next/link";
import Header from "@/app/header";

export default function DatabaseDown() {
  return (
    <main className="mx-auto w-full max-w-md px-5 pb-12 pt-4 space-y-6">
      <Header />
      <section className="rounded-3xl bg-accent-soft border border-line p-5 space-y-2">
        <h1 className="font-bold">قاعدة البيانات متوقفة الحين</h1>
        <p className="text-sm">
          هذه الصفحة تحتاجها. تقدرين تسجلين أكلك من{" "}
          <Link href="/" className="text-accent font-medium">
            الرئيسية
          </Link>
          ، وينحفظ على جوالك لين ترجع.
        </p>
      </section>
    </main>
  );
}
