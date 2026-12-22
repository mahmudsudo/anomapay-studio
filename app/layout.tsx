import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AnomaPay Studio",
  description: "A privacy-first payment identity and intent preflight experience for AnomaPay on BNB Chain.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
