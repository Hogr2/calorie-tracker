import { redirect } from "next/navigation";
import { login } from "@/lib/auth";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  async function loginAction(formData: FormData) {
    "use server";
    const password = String(formData.get("password") ?? "");
    const ok = await login(password);
    if (!ok) {
      // رسالة محايدة، ولا نسجّل كلمة المرور المُدخلة في أي مكان
      redirect("/login?error=1");
    }
    redirect("/");
  }

  return (
    <main className="mx-auto w-full max-w-md px-5 pt-24">
      <div className="rounded-3xl bg-surface border border-line p-6 space-y-4">
        <h1 className="text-xl font-bold text-center">سعرات</h1>
        <form action={loginAction} className="space-y-3">
          <input
            type="password"
            name="password"
            placeholder="كلمة المرور"
            required
            className="w-full h-12 rounded-xl border border-line bg-surface px-3 text-base"
          />
          <button
            type="submit"
            className="w-full h-12 rounded-xl bg-accent text-accent-ink text-base font-medium"
          >
            دخول
          </button>
        </form>
        {error && (
          <p className="text-sm text-muted text-center">
            كلمة المرور غير صحيحة
          </p>
        )}
      </div>
    </main>
  );
}
