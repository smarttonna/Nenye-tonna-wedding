import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: process.env.GALLERY_TITLE || "Wedding Gallery",
  description: process.env.GALLERY_SUBTITLE || "Private Wedding Photo Collection",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full scroll-smooth antialiased">
      <body className="min-h-full bg-[#faf9f6] text-[#1c1917] font-sans">
        {children}
      </body>
    </html>
  );
}
