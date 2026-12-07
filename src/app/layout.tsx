import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Geist, Noto_Sans_Devanagari } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/providers";
import { MODE_COOKIE, ACCENT_COOKIE, parseAccent, parseMode } from "@/lib/theme";
import type { ThemeAccent, ThemeMode } from "@/lib/theme";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const notoDeva = Noto_Sans_Devanagari({
  variable: "--font-noto-deva",
  subsets: ["devanagari"],
});

export const metadata: Metadata = {
  title: {
    default: "Lumina — AI learning workspace",
    template: "%s · Lumina",
  },
  description:
    "Turn YouTube videos and documents into summaries, concepts, notes, quizzes and a personal AI tutor.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8fafc" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1120" },
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const cookieStore = await cookies();
  const mode: ThemeMode = parseMode(cookieStore.get(MODE_COOKIE)?.value);
  const accent: ThemeAccent = parseAccent(cookieStore.get(ACCENT_COOKIE)?.value);

  return (
    <html
      lang="en"
      data-bs-theme={mode}
      data-accent={accent}
      className={`${geistSans.variable} ${notoDeva.variable}`}
      style={{ fontFamily: "var(--font-geist-sans)" }}
    >
      <body className="d-flex flex-column min-vh-100">
        <Providers initialMode={mode} initialAccent={accent}>
          {children}
        </Providers>
      </body>
    </html>
  );
}
