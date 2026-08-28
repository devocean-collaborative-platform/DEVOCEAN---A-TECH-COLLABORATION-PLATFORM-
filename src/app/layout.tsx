import type { Metadata } from 'next'
import { Lexend, JetBrains_Mono, Inter, Manrope, Orbitron, Michroma, Open_Sans, Fredoka } from 'next/font/google'
import { ClerkProvider } from '@clerk/nextjs'
import Script from 'next/script'
import { Toaster } from 'sonner'
import { Provider as QueryProvider } from '@/providers/QueryProvider'
import { ThemeProvider } from '@/providers/ThemeProvider'
import SplashWrapper from '@/components/layout/SplashWrapper'
import PWAInstallBanner from '@/components/layout/PWAInstallBanner'
import { PostHogProvider } from '@/components/providers/PostHogProvider'
import SmoothScrolling from '@/components/providers/SmoothScrolling'
import { PullToRefresh } from '@/components/ui/PullToRefresh'
import '../styles/globals.css'
import '../styles/shiny.css'
import '../styles/smoky.css'

const fredoka = Fredoka({
  subsets: ['latin'],
  variable: '--font-fredoka',
  display: 'swap',
})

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
  variable: '--font-inter',
  display: 'swap',
})

const manrope = Manrope({
  subsets: ['latin'],
  variable: '--font-manrope',
  display: 'swap',
})

const orbitron = Orbitron({
  subsets: ['latin'],
  variable: '--font-orbitron',
  display: 'swap',
})

const michroma = Michroma({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-michroma',
  display: 'swap',
})

const openSans = Open_Sans({
  subsets: ['latin'],
  variable: '--font-open-sans',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'DEVOCEAN | Find Your Perfect Tech Co-Builder',
  description: 'Connect with developers, AI engineers, designers, and every type of tech professional to build the future together.',
  icons: {
    icon: [
      { url: '/logo-original.png', sizes: '32x32', type: 'image/png' },
      { url: '/logo-original.png', sizes: '96x96', type: 'image/png' },
      { url: '/logo-original.png', sizes: '256x256', type: 'image/png' },
      { url: '/logo-original.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/logo-original.png', sizes: '180x180', type: 'image/png' },
    ],
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <Script 
          src="https://cdn.lordicon.com/lordicon.js" 
          strategy="lazyOnload"
        />
        <Script id="disable-console" strategy="afterInteractive">
          {`
            if (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
              console.log = () => {};
              console.debug = () => {};
              console.info = () => {};
              console.warn = () => {};
            }
          `}
        </Script>
        <Script id="chunk-load-error-handler" strategy="beforeInteractive">
          {`
            window.addEventListener('error', function(event) {
              if (event.message && (event.message.includes('Loading chunk') || event.message.includes('ChunkLoadError'))) {
                if (!sessionStorage.getItem('chunk_load_error_reloaded')) {
                  sessionStorage.setItem('chunk_load_error_reloaded', 'true');
                  window.location.reload();
                }
              }
            });
            window.addEventListener('unhandledrejection', function(event) {
              if (event.reason && (event.reason.name === 'ChunkLoadError' || (event.reason.message && event.reason.message.includes('Loading chunk')))) {
                if (!sessionStorage.getItem('chunk_load_error_reloaded')) {
                  sessionStorage.setItem('chunk_load_error_reloaded', 'true');
                  window.location.reload();
                }
              }
            });
          `}
        </Script>
      </head>
      <body
        className={`
          ${lexend.variable} ${mona.variable} ${manrope.variable} ${mono.variable} ${orbitron.variable} ${michroma.variable} ${openSans.variable} ${fredoka.variable}
          font-lexend bg-background text-foreground antialiased selection:bg-brand-purple/30
        `}
        suppressHydrationWarning
      >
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
          <ThemeProvider
            attribute="class"
            defaultTheme="dark"
            enableSystem
            disableTransitionOnChange
          >
            <QueryProvider>
              <PostHogProvider>
                <SmoothScrolling>
                    <PWAInstallBanner />
                    <PullToRefresh />
                    <SplashWrapper>
                    {children}
                  </SplashWrapper>
                </SmoothScrolling>
              </PostHogProvider>
              <Toaster 
                position="bottom-right" 
                toastOptions={{
                  className: 'font-mona',
                }}
              />
            </QueryProvider>
          </ThemeProvider>
        </ClerkProvider>

      </body>
    </html>
  )
}
