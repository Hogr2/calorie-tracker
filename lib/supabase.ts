import "server-only"; // يفشل البناء إذا استُورد هذا الملف من Client Component
import { createClient } from "@supabase/supabase-js";

// بلا رابط ومفتاح يعمل التطبيق كدفتر على الجوال فقط، وهذا وضع مقصود
export const hasDatabase = () =>
  Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  );

// مشروع متوقف يجب ألا يعلّق الصفحة: مهلة قصيرة، وأي عطل يرجع 500 عادي
// لأن المكتبة تعيد المحاولة عدة ثوانٍ عند انقطاع الشبكة أو 503.
async function quickFetch(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> {
  try {
    const res = await fetch(input, {
      ...init,
      signal: AbortSignal.timeout(6000),
    });
    if (res.status < 500) return res;
    return Response.json({ message: `status ${res.status}` }, { status: 500 });
  } catch {
    return Response.json({ message: "unreachable" }, { status: 500 });
  }
}

// عميل الخادم فقط: مفتاح service_role يتجاوز RLS كلياً.
// يُعامل كمثل كلمة مرور root — لا يُطبع ولا يُسجّل ولا يصل للمتصفح أبداً.
export function createServiceClient() {
  // بلا إعدادات يفشل الاستعلام بهدوء فيعمل وضع الجوال بدل أن تنكسر الصفحة
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "http://unset.invalid";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "unset";
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: quickFetch },
  });
}
