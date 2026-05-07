import type { Metadata } from 'next'
import { Lexend, JetBrains_Mono, Inter, Orbitron, Michroma, Open_Sans } from 'next/font/google'
import { ClerkProvider } from '@clerk/nextjs'
import Script from 'next/script'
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

const openSans = Open_Sans({
  subsets: ['latin'],
  variable: '--font-open-sans',
  display: 'swap',
})

import SplashWrapper from '@/components/layout/SplashWrapper'
import SmokyBackground from '@/components/layout/SmokyBackground'
import { ThemeProvider } from '@/providers/ThemeProvider'
import { PostHogProvider } from '@/components/providers/PostHogProvider'

export const metadata: Metadata = {
  title: 'DEVOCEAN | Find Your Perfect Tech Co-Builder',
  description: 'Connect with developers, AI engineers, designers, and every type of tech professional to build the future together.',
  icons: {
    icon: '/logo-original.png',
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
          logoImageUrl: 'https://img.logoipsum.com/296.svg',
          socialButtonsPlacement: 'bottom',
          socialButtonsVariant: 'blockButton',
        },
        variables: {
          colorPrimary: '#ffffff',
          colorBackground: '#0B0B10',
          colorText: '#ffffff',
          colorInputBackground: '#13131A',
          colorInputText: '#ffffff',
          fontFamily: 'var(--font-lexend)',
          spacingUnit: '1.1rem',
          borderRadius: '0.5rem',
        },
        elements: {
          card: 'bg-[#0B0B10]/90 backdrop-blur-xl border border-white/5 shadow-2xl rounded-2xl relative overflow-hidden p-8 custom-auth-card mx-auto max-w-[400px]',
          headerTitle: 'text-[28px] font-bold text-white',
          headerSubtitle: 'hidden',
          formFieldLabel: 'text-sm text-gray-400 font-normal mb-1.5',
          formFieldInput: 'bg-[#13131A] border border-white/5 rounded-md text-white h-11 px-4 focus:border-white/20 transition-colors',
          formButtonPrimary: 'bg-[#EAEAEA] text-black font-bold h-11 rounded-md relative overflow-hidden hover:bg-white transition-all mt-4 custom-glow-button border border-white/10 flex items-center justify-center',
          socialButtonsBlockButton: 'bg-transparent border border-white/10 rounded-md h-11 hover:bg-white/5 text-white justify-center flex gap-3 transition-colors shadow-none',
          socialButtonsBlockButtonText: 'font-medium text-[14px]',
          socialButtonsBlockButtonArrow: 'hidden',
          dividerLine: 'bg-white/10',
          dividerText: 'text-gray-500 text-xs px-3',
          footerActionText: 'text-gray-400',
          footerActionLink: 'text-white font-medium hover:text-gray-300 ml-1',
          formFieldRow: 'mb-4',
          identityPreviewText: 'text-gray-300',
          identityPreviewEditButtonIcon: 'text-gray-400 hover:text-white',
          logoImage: 'h-8 w-auto mb-4',
          main: 'gap-6',
        },
      }}
      localization={{
        signUp: {
          start: {
            title: 'Create new account',
            subtitle: ' ',
          }
        },
        signIn: {
          start: {
            title: 'Sign in to your account',
            subtitle: ' ',
          }
        }
      }}
    >
      <html lang="en" className="scroll-smooth" suppressHydrationWarning>
        <body
          suppressHydrationWarning
          className={`
            ${lexend.variable} ${mona.variable} ${mono.variable} ${orbitron.variable} ${michroma.variable} ${openSans.variable}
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
          <Script 
            src="https://cdn.lordicon.com/lordicon.js" 
            strategy="afterInteractive"
          />
        </body>
      </html>
    </ClerkProvider>

  )
}
