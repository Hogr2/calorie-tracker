import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// في Next.js 16 اسم middleware أصبح proxy (نفس الوظيفة).
//
// هذه طبقة تحويل تفاؤلية للواجهة فقط: تتحقق من وجود كوكي الجلسة
// لا من صحتها. الضمانة الحقيقية هي requireAuth() (تحقق توقيع HMAC)
// في أول سطر من كل Server Action وكل صفحة — لا تعتمد على هذا الملف وحده.
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/login") {
    return NextResponse.next();
  }

  if (!request.cookies.get("session")) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  // يستثني: /login، ملفات Next الداخلية، الأيقونة، وأي ملف ساكن له امتداد
  // (لاحقاً: أضف manifest الـ PWA وservice worker هنا عند بنائهما)
  matcher: ["/((?!_next|login|favicon\\.ico|.*\\..*).*)"],
};
