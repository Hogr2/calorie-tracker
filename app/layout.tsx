import type { Metadata } from "next";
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
      <body className="min-h-full flex flex-col font-sans" suppressHydrationWarning>
        {/* عمود المحتوى الكريمي: على الجوال يملأ الشاشة، وعلى الشاشات
            العريضة يجلس على أرضية أعمق قليلاً (DESIGN.md §4) */}
        <div className="mx-auto w-full max-w-md flex-1 bg-bg">{children}</div>
      </body>
    </html>
  );
}
