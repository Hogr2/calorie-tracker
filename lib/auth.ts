import "server-only";
import { createHash, createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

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

export async function login(password: string): Promise<boolean> {
  const expected = process.env.APP_PASSWORD;
  if (!expected || !safeEqual(password, expected)) {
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

export async function requireAuth(): Promise<void> {
  if (!(await getSession())) {
    redirect("/login");
  }
}

export async function logout(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}
