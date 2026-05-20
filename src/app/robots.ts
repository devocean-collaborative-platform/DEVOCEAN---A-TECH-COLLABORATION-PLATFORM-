import { MetadataRoute } from 'next'

/**
 * Next.js Robots.txt Generator
 * Directs search engine crawlers (like Googlebot) on what paths to index
 * while securing private user dashboards and API routes.
 */
export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://devocean.co'

  return {
    rules: {
      userAgent: '*',
      allow: [
        '/',
        '/client-reach',
        '/talent',
        '/opinions',
        '/profile/',
        '/projects/',
        '/profession/',
      ],
      disallow: [
        '/admin/',
        '/client-portal/',
        '/workspace/',
        '/active-team/',
        '/settings/',
        '/api/',
        '/sign-in',
        '/sign-up',
        '/onboarding',
      ],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}
