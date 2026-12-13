import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "REDACTED — The Casefile",
  description:
    "Four investigators. Eight sealed clues. One altered truth. A confidential detective game powered by Zama FHEVM.",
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
