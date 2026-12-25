import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "بوابة مزود منظومة الوادي | Alwaadi Enterprise API",
  description: "منصة مزود منظومة الوادي لإدارة حسابات التطبيقات والتوثيق الأمني المتقدم",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-screen antialiased selection:bg-purple-500/40 selection:text-white">
        {children}
      </body>
    </html>
  );
}
