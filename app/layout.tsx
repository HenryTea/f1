import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "F1 Analytics",
  description: "Formula 1 season analytics and race data.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
