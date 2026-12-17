import { createServiceClient } from "@/lib/supabase";

// خطة Supabase المجانية توقف المشروع بعد أسبوع تقريباً من قلة النشاط.
// Vercel Cron يستدعي هذا المسار يومياً (vercel.json) ليقرأ من كل جدول.
// مفتوح بلا مفتاح عمداً: قراءة خفيفة تُرجع نجاحاً أو فشلاً فقط، بلا أي بيانات.
export const dynamic = "force-dynamic";

const TABLES = [
  "foods",
  "portions",
  "entries",
  "settings",
  "saved_meals",
  "saved_meal_items",
] as const;

export async function GET() {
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
