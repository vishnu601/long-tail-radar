import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Long-Tail Radar",
  description: "New Solana pools, scored for risk. Data by CoinGecko API.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
