import type { Metadata, Viewport } from "next";
// Same two typefaces as Hevalx, bundled from npm (not downloaded from Google during the build).
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/manrope";
import "./globals.css";
import AppShell from "@/components/AppShell";
import RegisterSW from "@/components/RegisterSW";

export const metadata: Metadata = {
  title: "AlertGov: from citizen reports to actionable public intelligence",
  description: "Report public-service problems in Kwara State and see what is being done about them.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon-192.png", apple: "/icon-192.png" },
  appleWebApp: { capable: true, title: "AlertGov" },
};

export const viewport: Viewport = { themeColor: "#111d30", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AppShell>{children}</AppShell>
        <RegisterSW />
      </body>
    </html>
  );
}
