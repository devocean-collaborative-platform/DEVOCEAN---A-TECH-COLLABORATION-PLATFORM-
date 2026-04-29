import type { Metadata } from 'next'
import { Lexend, JetBrains_Mono, Inter, Orbitron, Michroma } from 'next/font/google'
import { ClerkProvider } from '@clerk/nextjs'
import { Toaster } from 'sonner'
import { Provider as QueryProvider } from '@/providers/QueryProvider'
import '../styles/globals.css'
import '../styles/shiny.css'
import '../styles/smoky.css'
import { NextSSRPlugin } from "@uploadthing/react/next-ssr-plugin";
import { extractRouterConfig } from "uploadthing/server";
import { ourFileRouter } from "@/lib/uploadthing";

const lexend = Lexend({
  subsets: ['latin'],
  variable: '--font-lexend',
  display: 'swap',
})

const mono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
})

const mona = Inter({
  subsets: ['latin'],
  variable: '--font-mona',
  display: 'swap',
})

const orbitron = Orbitron({
  subsets: ['latin'],
  variable: '--font-orbitron',
  display: 'swap',
})

const michroma = Michroma({
  weight: ['400'],
  subsets: ['latin'],
  variable: '--font-michroma',
  display: 'swap',
})

import SplashWrapper from '@/components/layout/SplashWrapper'
import SmokyBackground from '@/components/layout/SmokyBackground'
import { ThemeProvider } from '@/providers/ThemeProvider'
import { PostHogProvider } from '@/components/providers/PostHogProvider'

export const metadata: Metadata = {
  title: 'DEVSYNQ | Find Your Perfect Tech Co-Builder',
  description: 'Connect with developers, AI engineers, designers, and every type of tech professional to build real projects together.',
  icons: {
    icon: '/devsynqlogo.png',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <ClerkProvider
      afterSignOutUrl="/"
      appearance={{
        layout: {
          logoImageUrl: '/devsynqlogo.png',
        },
        variables: {
          colorPrimary: '#7B2FFF',
          fontFamily: 'var(--font-mona)',
        },
      }}
    >
      <html lang="en" className="scroll-smooth" suppressHydrationWarning>
        <body
          suppressHydrationWarning
          className={`
            ${lexend.variable} ${mona.variable} ${mono.variable} ${orbitron.variable} ${michroma.variable}
            font-lexend bg-background text-foreground antialiased selection:bg-brand-purple/30
          `}
        >
          <ThemeProvider
            attribute="class"
            defaultTheme="dark"
            enableSystem
            disableTransitionOnChange
          >
            <QueryProvider>
              <NextSSRPlugin
                /**
                 * The `extractRouterConfig` will extract the route config from your
                 * HTTP router to prevent additional lookups at runtime.
                 */
                routerConfig={extractRouterConfig(ourFileRouter)}
              />
              <PostHogProvider>
                <SplashWrapper>
                  {children}
                </SplashWrapper>
              </PostHogProvider>
              <Toaster 
                position="bottom-right" 
                toastOptions={{
                  className: 'font-mona',
                }}
              />
            </QueryProvider>
          </ThemeProvider>
        </body>
      </html>
    </ClerkProvider>

  )
}

