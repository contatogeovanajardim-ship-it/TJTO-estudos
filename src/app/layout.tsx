import type { Metadata, Viewport } from "next";
import "./globals.css";
import { getDb } from "@/db";
import { getAppearance, getProfile } from "@/lib/settings";

export async function generateMetadata(): Promise<Metadata> {
  const profile = await getProfile(getDb()).catch(() => null);
  return { title: profile?.systemName ?? "Central de Estudos TJTO", icons: { icon: "/icon.svg" } };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { theme } = await getAppearance(getDb()).catch(() => ({ theme: "claro" as const }));
  return (
    <html lang="pt-BR" className={theme === "escuro" ? "dark" : undefined} suppressHydrationWarning>
      <head>
        {theme === "sistema" && (
          <script
            dangerouslySetInnerHTML={{
              __html: "if(matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.classList.add('dark')",
            }}
          />
        )}
      </head>
      <body>{children}</body>
    </html>
  );
}
