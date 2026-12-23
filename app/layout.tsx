import type { Metadata } from "next";
import "./globals.css";
import GlassEffects from "./GlassEffects";

export const metadata: Metadata = {
  title: "Lakshya Educational Hub",
  description: "Attendance, tuition fees and student records",
  icons: {
    icon: "/brand/mark.png",
    apple: "/brand/mark.png",
    shortcut: "/brand/mark.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-look="dusk">
      <body className="antialiased"><GlassEffects />{children}</body>
    </html>
  );
}
