import type { Metadata, Viewport } from "next";
import "./globals.css";
import GlassEffects from "./GlassEffects";

export const metadata: Metadata = {
  title: "Lakshya Educational Hub — ERP 2.0",
  description: "Attendance, tuition fees, academics and student management — Kim, Surat.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Lakshya ERP",
  },
  icons: {
    icon: "/brand/mark.png",
    apple: "/brand/mark.png",
    shortcut: "/brand/mark.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#292827",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-look="dusk">
      <body className="antialiased">
        <GlassEffects />
        {children}
      </body>
    </html>
  );
}
