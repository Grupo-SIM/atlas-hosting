import { Geist, Roboto } from "next/font/google";
import { type ReactNode, Suspense } from "react";
import { ThemeProvider } from "@/components/ThemeProvider";
import "./globals.css";
import type { Metadata } from "next";
import { N8nChatWrapper } from "@/components/N8nChatWrapper";
import { QuietBoundary } from "@/components/QuietBoundary";
import { LocalInteractionFeedback } from "@/components/ui/LocalInteractionFeedback";
import { NavigationIndicator } from "@/components/ui/NavigationIndicator";
import { Toaster } from "@/components/ui/sonner";

const roboto = Roboto({
  display: "swap",
  subsets: ["latin"],
  variable: "--font-roboto",
  weight: ["100", "300", "400", "500", "700", "900"],
});

/** Só o Criador com IA usa (`globals.css`), então não é pré-carregada nas outras telas. */
const geist = Geist({
  display: "swap",
  preload: false,
  subsets: ["latin"],
  variable: "--font-geist",
});

export const metadata: Metadata = {
  description:
    "Hospedagem de sites profissional com alta performance, segurança e suporte 24/7. SSL grátis, 99.9% de uptime e painel de controle fácil.",
  title: "Atlas Hosting - Hospedagem Profissional de Sites",
};

export const viewport = {
  initialScale: 1,
  maximumScale: 1,
  width: "device-width",
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="pt-BR" suppressHydrationWarning={true}>
      <body
        className={`${roboto.className} ${roboto.variable} ${geist.variable} antialiased`}
        suppressHydrationWarning={true}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          disableTransitionOnChange={true}
          enableSystem={false}
        >
          {children}
          <QuietBoundary name="feedback de clique">
            <LocalInteractionFeedback />
          </QuietBoundary>
          <QuietBoundary name="indicador de navegação">
            <Suspense fallback={null}>
              <NavigationIndicator />
            </Suspense>
          </QuietBoundary>
          <Toaster />
          <QuietBoundary name="chat Atlas IA">
            <N8nChatWrapper />
          </QuietBoundary>
        </ThemeProvider>
      </body>
    </html>
  );
}
