import "server-only";
import { createHash, createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { hasDatabase } from "@/lib/supabase";

const COOKIE_NAME = "session";
const MAX_AGE_SECONDS = 365 * 24 * 60 * 60; // سنة

// يسمح بفارق توقيت بسيط بين جهاز الإصدار وجهاز التحقق (clock skew):
// توكن يبدو صادراً "من المستقبل" بثوانٍ قليلة يُقبل. لا علاقة له بعمر
// الجلسة الأقصى — الحد الأعلى (MAX_AGE_SECONDS) يبقى كما هو تماماً.
const CLOCK_SKEW_SECONDS = 5;

function sessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) {
    throw new Error("SESSION_SECRET غير مضبوط");
  }
  return secret;
}

function sign(payload: string): string {
  return createHmac("sha256", sessionSecret())
    .update(payload)
    .digest("base64url");
}

// مقارنة ثابتة الزمن: نمرر كلا الطرفين عبر SHA-256 أولاً حتى يتساوى
// الطولان (timingSafeEqual يرمي خطأ عند اختلاف الطول، واختلاف الطول
// نفسه يسرّب معلومة)
function safeEqual(a: string, b: string): boolean {
  const hashA = createHash("sha256").update(a).digest();
  const hashB = createHash("sha256").update(b).digest();
  return timingSafeEqual(hashA, hashB);
}

// مفتاح الرابط الخاص. ACCESS_KEY أقصر من 24 حرفاً يُرفض لأن تخمينه ممكن.
// بلا ACCESS_KEY تُستخدم كلمة المرور القديمة APP_PASSWORD من الإعداد السابق.
export function accessKey(): string | null {
  const key = process.env.ACCESS_KEY;
  if (key) return key.length >= 24 ? key : null;
  return process.env.APP_PASSWORD || null;
}

// لا شاشة دخول: رابط خاص /enter?k=… يفتح الجلسة لسنة
export async function enterWithKey(key: string): Promise<boolean> {
  const expected = accessKey();
  if (!expected || !safeEqual(key, expected)) {
    return false;
  }

  const payload = Buffer.from(
    JSON.stringify({ iat: Math.floor(Date.now() / 1000) })
  ).toString("base64url");
  const token = `${payload}.${sign(payload)}`;

  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true, // إلزامي: بدونه أي سكربت محقون يسرق الجلسة
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });

  return true;
}

export async function getSession(): Promise<boolean> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return false;

  const dot = token.lastIndexOf(".");
  if (dot <= 0) return false;

  const payload = token.slice(0, dot);
  const signature = token.slice(dot + 1);

  if (!safeEqual(signature, sign(payload))) return false;

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    const iat = Number(data?.iat);
    if (!Number.isFinite(iat)) return false;
    const ageSeconds = Math.floor(Date.now() / 1000) - iat;
    return ageSeconds >= -CLOCK_SKEW_SECONDS && ageSeconds <= MAX_AGE_SECONDS;
  } catch {
    return false;
  }
}

// بلا قاعدة بيانات لا يوجد على الخادم ما يُحمى: التطبيق مفتوح مباشرة
export async function requireAuth(): Promise<void> {
  if (!hasDatabase()) return;
  if (!(await getSession())) {
    redirect("/login");
  }
}
