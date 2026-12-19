import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AnomaPay Studio",
  description: "Understand and preflight private payment intents before authorization.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
