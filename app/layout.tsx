import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "词境",
  description: "把你背过的词,编成你自己的语境,再练到会用。",
  appleWebApp: { capable: true, title: "词境", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F7F7FA",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        
        {children}
      </body>
    </html>
  );
}
