import type { Metadata, Viewport } from "next";
import { PwaRegister } from "@/components/pwa-register";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rayline Field — ระบบงานติดตั้งหน้างาน",
  description: "แอพทีมช่างหน้างาน Rayline Power",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Rayline Field",
  },
  icons: {
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#0f172a",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th">
      <body className="min-h-screen bg-slate-50 text-slate-950 antialiased">
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
