import manifest from "@/public/manifest.json";
import { accessKey, getSession } from "@/lib/auth";
import { hasDatabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

// تطبيق الشاشة الرئيسية على iPhone قد لا يرث كوكي Safari، فيبدأ من
// الرابط الخاص. المفتاح لا يُرسل إلا لمن عنده جلسة صالحة أصلاً.
export async function GET() {
  const key = accessKey();
  const start_url =
    hasDatabase() && key && (await getSession())
      ? `/enter?k=${encodeURIComponent(key)}`
      : "/";
  return Response.json(
    { ...manifest, id: "/", start_url },
    {
      headers: {
        "Content-Type": "application/manifest+json",
        "Cache-Control": "private, no-store",
      },
    }
  );
}
