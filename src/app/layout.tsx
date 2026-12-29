import type { Metadata } from "next";
import { ClerkProvider } from '@clerk/nextjs'
import { clerkAppearance } from '@/lib/clerkAppearance'
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import Script from "next/script";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

const BASE_URL = "https://omnibid.ghulam-mustafa.com";
const GITHUB_URL = "https://github.com/GhulamMustufa/omnibid";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || BASE_URL),
  alternates: { canonical: "/" },
  title: {
    default: "OmniBid — Freelance Job Checker",
    template: "%s | OmniBid",
  },
  description:
    "Paste a freelance job. OmniBid checks your skills, the pay, and signs the client is real — then says Apply, Maybe, or Skip, with reasons and a proposal draft.",
  keywords: [
    "AI freelance job analyzer",
    "freelance opportunity analysis",
    "Upwork job analyzer",
    "freelance job scoring",
    "AI freelance assistant",
    "freelance proposal generator",
    "AI opportunity intelligence",
    "freelance job evaluation",
    "OmniBid",
    "freelance decision engine",
  ],
  authors: [{ name: "Ghulam Mustufa", url: GITHUB_URL }],
  creator: "Ghulam Mustufa",
  publisher: "Ghulam Mustufa",
  category: "Technology",
  applicationName: "OmniBid",

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },

  icons: {
    icon: "/icon.svg",
    shortcut: "/icon.svg",
    apple: "/icon.svg",
  },

  openGraph: {
    type: "website",
    locale: "en_US",
    url: BASE_URL,
    siteName: "OmniBid",
    title: "OmniBid — Know which freelance jobs are worth your time",
    description:
      "Paste a freelance job. OmniBid checks skills, pay, and the client — then says Apply, Maybe, or Skip.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "OmniBid — Freelance Job Checker" }],
  },

  twitter: {
    card: "summary_large_image",
    title: "OmniBid — Know which freelance jobs are worth your time",
    description:
      "Paste a freelance job. Get Apply, Maybe, or Skip with clear reasons and a proposal draft.",
    images: ["/opengraph-image"],
    creator: "@GhulamMustufa",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "OmniBid — freelance job analyzer",
  url: BASE_URL,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  description:
    "Check a freelance job before you apply. OmniBid reads the job, your skills, and the pay, then says Apply, Maybe, or Skip with reasons and a proposal draft.",
  author: {
    "@type": "Person",
    name: "Ghulam Mustufa",
    url: GITHUB_URL,
  },
  programmingLanguage: ["TypeScript", "Next.js"],
};

import { ThemeProvider } from "@/components/ThemeProvider";
import { Toaster } from 'react-hot-toast';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <head>
        <Script
          id="json-ld"
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body className="min-h-full flex flex-col bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
          disableTransitionOnChange
        >
          <ClerkProvider appearance={clerkAppearance} signInUrl="/sign-in" signUpUrl="/sign-up" afterSignOutUrl="/">
            {children}
            <Toaster position="bottom-right" />
          </ClerkProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
