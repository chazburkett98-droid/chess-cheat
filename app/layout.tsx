import type { Metadata } from "next";
import "./globals.css";
import { AgentationProvider } from "@/components/AgentationProvider";

export const metadata: Metadata = {
  title: "ChessVision — Local chess analysis",
  description: "A clearer view of the board. Local screen recognition and Stockfish chess analysis.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-[family-name:var(--font-body)] antialiased">
        {children}
        <AgentationProvider />
      </body>
    </html>
  );
}
