import { redirect } from "next/navigation";
import { enterWithKey } from "@/lib/auth";

export const dynamic = "force-dynamic";

// الرابط الخاص: /enter?k=ACCESS_KEY يفتح التطبيق مباشرة بلا شاشة دخول
export async function GET(request: Request) {
  const key = new URL(request.url).searchParams.get("k") ?? "";
  redirect((await enterWithKey(key)) ? "/" : "/login");
}
