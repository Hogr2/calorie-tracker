import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import "./globals.css";

const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "700"],
  variable: "--font-plex-arabic",
});

export const metadata: Metadata = {
  title: "سعرات",
  description: "دفتر سعرات شخصي",
  icons: {
    // iOS يقرأ أيقونة الشاشة الرئيسية من هذا الوسم فقط، لا من manifest
    apple: "/apple-touch-icon.png",
    icon: [{ url: "/favicon.ico", sizes: "32x32" }],
  },
  appleWebApp: {
    capable: true, // يُصدر mobile-web-app-capable (المعيار الحديث)
    statusBarStyle: "default",
    title: "سعرات",
  },
  other: {
    // النسخة القديمة بالبادئة apple- احتياطاً لإصدارات iOS الأقدم
    "apple-mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  // كريمة DESIGN.md — قيمة واحدة فاتحة، لا وضع داكن
  themeColor: "#faf6f0",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={`${plexArabic.variable} h-full antialiased`}
    >
      <head>
        {/* بالكوكي: أيقونة الشاشة الرئيسية تحمل الرابط الخاص (app-manifest) */}
        <link
          rel="manifest"
          href="/app-manifest"
          crossOrigin="use-credentials"
        />
      </head>
      <body className="min-h-full flex flex-col font-sans" suppressHydrationWarning>
        {/* عمود المحتوى الكريمي: على الجوال يملأ الشاشة، وعلى الشاشات
            العريضة يجلس على أرضية أعمق قليلاً (DESIGN.md §4) */}
        <div className="mx-auto w-full max-w-md flex-1 bg-bg">{children}</div>
      </body>
    </html>
  );
}
