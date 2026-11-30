import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Audible — Football Intelligence", description: "NFL & college football chatbot with stats, charts and a saved analysis library" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
