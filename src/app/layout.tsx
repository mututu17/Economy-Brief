import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Economy Brief",
  description: "여러 플랫폼의 경제 뉴스를 수집하고 Gemini AI로 요약하는 개인용 경제 브리핑",
};

export const viewport: Viewport = { themeColor: "#0b1f3a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="min-h-screen bg-white font-sans">{children}</body>
    </html>
  );
}
