import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Fin-Lumen | Nifty 10-day range",
  description: "Expected 10-session Nifty range with a tracked record",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
