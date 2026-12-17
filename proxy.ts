import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// في Next.js 16 اسم middleware أصبح proxy (نفس الوظيفة).
//
// هذه طبقة تحويل تفاؤلية للواجهة فقط: تتحقق من وجود كوكي الجلسة
// لا من صحتها. الضمانة الحقيقية هي requireAuth() (تحقق توقيع HMAC)
// في أول سطر من كل Server Action وكل صفحة — لا تعتمد على هذا الملف وحده.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // بلا قاعدة بيانات لا يوجد ما يُحمى (انظر requireAuth)
  const hasDatabase =
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (pathname === "/login" || !hasDatabase) {
    return NextResponse.next();
  }

  if (!request.cookies.get("session")) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  // يستثني: /login و/enter و/app-manifest، مسار /api/keep-alive (محمي بـ CRON_SECRET)، ملفات Next الداخلية، الأيقونة، وأي ملف ساكن له امتداد
  // (لاحقاً: أضف manifest الـ PWA وservice worker هنا عند بنائهما)
  matcher: ["/((?!_next|login|api/keep-alive$|enter$|app-manifest$|favicon\\.ico|.*\\..*).*)"],
};
