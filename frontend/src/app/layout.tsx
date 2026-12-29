import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { RecruiterModeProvider } from "@/components/recruiter-mode-context";
import { LanguageProvider } from "@/components/language-context";
import { AppSidebar } from "@/components/app-sidebar";
import { AppHeader } from "@/components/app-header";
import { AppFooter } from "@/components/app-footer";

export const metadata: Metadata = {
  title: "DevForge Core — Learn programming and web development",
  description: "Free programming courses, interactive code exercises and learning paths for aspiring developers.",
  openGraph: {
    title: "DevForge Core — Learn programming and web development",
    description: "Learn Python, C#, SQL and web development through practical exercises.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="de" data-scroll-behavior="smooth" suppressHydrationWarning className="h-full antialiased">
      <body className="min-h-screen flex flex-col bg-background text-foreground font-sans">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <LanguageProvider>
            <RecruiterModeProvider>
              <div className="flex h-dvh min-w-0 overflow-hidden">
                {/* Skip to main content for WCAG 2.1 AA keyboard accessibility */}
                <a
                  href="#main-content"
                  className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-primary focus:p-3 focus:text-primary-foreground"
                >
                  Skip to main content
                </a>

                {/* Sidebar with open linear navigation */}
                <AppSidebar />

                {/* Main Content Area */}
                <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
                  <AppHeader />
                  <main id="main-content" tabIndex={-1} className="min-h-0 min-w-0 flex-1 overflow-y-auto outline-none">
                    {children}
                  </main>
                  <AppFooter />
                </div>
              </div>
            </RecruiterModeProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
