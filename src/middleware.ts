import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'
import { checkRateLimit } from '@/lib/rate-limit'

// ─── Public routes (no auth required) ────────────────────────────────────────
const isPublicRoute = createRouteMatcher([
  '/',                        // Landing page
  '/home',                    // Home page (post-login redirect target)
  '/profession(.*)',          // Domain/profession browse pages
  '/opinions',                // Public opinions feed
  '/opinions/(.*)',           // Individual opinion pages
  '/profile/(.*)',            // Public user profiles
  '/projects/(.*)',           // Public project detail pages
  '/login(.*)',               // Clerk sign-in
  '/signup(.*)',              // Clerk sign-up
  '/sign-in(.*)',             // Clerk default sign-in
  '/sign-up(.*)',             // Clerk default sign-up
  '/api/webhooks(.*)',        // Clerk + Svix webhooks (must stay public)
  '/api/stats/global',        // Global stats for landing page (public)
  '/api/uploadthing',         // UploadThing API (handles own auth)
])

// ─── Protected routes (redirect to /login if not authenticated) ───────────────
const isProtectedRoute = createRouteMatcher([
  '/active-team(.*)',         // Workspace / team pages
  '/onboarding',              // Onboarding flow
  '/profile/edit(.*)',        // Profile editing
  '/notifications(.*)',       // Notifications page
  '/saved(.*)',               // Saved profiles
  '/client-reach(.*)',        // Hiring / Job board (developer role)
  '/client-portal(.*)',       // Client dashboard (client role) — was missing!
  '/settings(.*)',            // Settings pages
  '/admin(.*)',               // Admin dashboard and management
])

// ─── API mutation routes (return 401 JSON if not authenticated) ───────────────
const isProtectedApiRoute = createRouteMatcher([
  '/api/collaboration(.*)',   // Send / respond to collab requests
  '/api/projects(.*)',        // Create / update / delete projects
  '/api/messages(.*)',        // Send workspace messages
  '/api/workspaces(.*)',      // Create / manage workspaces
  '/api/notifications(.*)',   // Mark notifications as read
  '/api/event-reminders(.*)', // Process scheduled event reminders
  '/api/events(.*)',          // Event reminders enable/status
  '/api/reviews(.*)',         // Submit collaboration reviews
  '/api/opinions(.*)',        // Create / edit opinions
  '/api/profile(.*)',         // Update user profile
  '/api/users(.*)',           // User profile updates (settings)
  '/api/onboarding(.*)',      // Submit onboarding data
  '/api/admin(.*)',           // Admin-only operations
  '/api/payments(.*)',        // Razorpay subscription & verification
  // NOTE: /api/uploadthing is intentionally excluded — uploadthing handles its own auth
])

export default clerkMiddleware(async (auth, request) => {
  // 1. Skip ALL logic for UploadThing immediately. 
  // This prevents any potential body-parsing or header interference.
  if (request.nextUrl.pathname.startsWith('/api/uploadthing')) {
    return NextResponse.next()
  }

  // 2. Skip Clerk auth for Razorpay webhook — uses its own HMAC signature.
  // Must bypass early to prevent body consumption by Clerk.
  if (request.nextUrl.pathname.startsWith('/api/payments/webhook')) {
    return NextResponse.next()
  }

  // 3. Rate Limit API Routes
  if (request.nextUrl.pathname.startsWith('/api/')) {
    // Determine the IP. Prioritize x-real-ip (guaranteed by Vercel), fallback to securely parsed x-forwarded-for
    const xRealIp = request.headers.get('x-real-ip')
    const xForwardedFor = request.headers.get('x-forwarded-for')
    const ip = xRealIp ?? (xForwardedFor ? xForwardedFor.split(',')[0].trim() : '127.0.0.1')
    const { success } = await checkRateLimit(ip)

    if (!success) {
      return NextResponse.json(
        { error: 'Too Many Requests', message: 'You have exceeded the rate limit. Please try again later.' },
        { status: 429 }
      )
    }
  }

  const { userId, redirectToSignIn } = await auth()

  // 1. Block unauthenticated access to protected API routes
  if (isProtectedApiRoute(request) && !userId) {
    return NextResponse.json(
      { error: 'Unauthorized', message: 'You must be signed in to perform this action.' },
      { status: 401 }
    )
  }

  // 2. Redirect unauthenticated users away from protected pages
  if (isProtectedRoute(request) && !userId) {
    return redirectToSignIn({ returnBackUrl: request.url })
  }

  // 3. Refresh Supabase session for PAGE routes only.
  // IMPORTANT: Skip this for API routes — this app uses Clerk for auth, not Supabase Auth.
  // Running updateSession on API routes causes the Supabase client to issue redirects
  // when it finds no Supabase session cookie, hijacking authenticated API calls.
  const isApiRoute = request.nextUrl.pathname.startsWith('/api/')
  if (!isApiRoute) {
    try {
      if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
        const { supabaseResponse } = await updateSession(request)
        return supabaseResponse
      }
    } catch (err) {
      console.error('[Middleware] Supabase session refresh failed:', err)
    }
  }

  return NextResponse.next()
})

export const config = {
  matcher: [
    /*
     * Match all request paths EXCEPT:
     * - _next/static  (static files)
     * - _next/image   (image optimization)
     * - favicon.ico   (favicon)
     * - Public file extensions
     */
    '/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|woff2?)$).*)',
    '/(api|trpc)(.*)',
  ],
}

