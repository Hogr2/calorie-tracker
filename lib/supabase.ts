import "server-only"; // يفشل البناء إذا استُورد هذا الملف من Client Component
import { createClient } from "@supabase/supabase-js";

// عميل الخادم فقط: مفتاح service_role يتجاوز RLS كلياً.
// يُعامل كمثل كلمة مرور root — لا يُطبع ولا يُسجّل ولا يصل للمتصفح أبداً.
export function createServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
