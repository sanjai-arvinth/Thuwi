import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "Thuwi",
  description: "Keyboard-first study & project tracker with a little RPG in it.",
};

export const viewport: Viewport = {
  themeColor: "#0d0e11",
  width: "device-width",
  initialScale: 1,
  // Draw under the notch / home indicator; the shell pads itself with safe-area insets.
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
