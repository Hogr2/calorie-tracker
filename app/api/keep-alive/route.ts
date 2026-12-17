import { createServiceClient } from "@/lib/supabase";

// خطة Supabase المجانية توقف المشروع بعد أسبوع تقريباً من قلة النشاط.
// Vercel Cron يستدعي هذا المسار يومياً (vercel.json) ليقرأ من كل جدول.
// لا يُرجع أي بيانات، ولا يعمل إلا بترويسة CRON_SECRET التي يرسلها Vercel.
export const dynamic = "force-dynamic";

const TABLES = [
  "foods",
  "portions",
  "entries",
  "settings",
  "saved_meals",
  "saved_meal_items",
] as const;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ ok: false }, { status: 401 });
  }

  const supabase = createServiceClient();
  for (const table of TABLES) {
    const { error } = await supabase.from(table).select("id").limit(1);
    if (error) {
      console.error(`keep-alive: ${table}: ${error.message}`);
      return Response.json({ ok: false }, { status: 500 });
    }
  }

  return Response.json({ ok: true });
}
