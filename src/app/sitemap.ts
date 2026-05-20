import { MetadataRoute } from 'next'
import { createAdminClient } from '@/lib/supabase/server'

/**
 * Next.js Dynamic Sitemap Generator
 * Dynamically crawls all static and dynamic paths (profiles, projects, domains, hiring posts)
 * to build search-engine indexable sitemaps.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://devocean.co'

  // 1. Core static routes
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1.0,
    },
    {
      url: `${baseUrl}/client-reach`,
      lastModified: new Date(),
      changeFrequency: 'always',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/talent`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.85,
    },
    {
      url: `${baseUrl}/opinions`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.8,
    },
  ]

  // 2. Predefined high-value developer profession domain routes
  const domains = [
    'frontend', 'backend', 'fullstack', 'uiux', 'mobile', 'cloud', 
    'devops', 'cybersec', 'datascience', 'dataeng', 'ai', 'ml', 
    'genai', 'agentic', 'sysdesign', 'distributed', 'iot', 'game'
  ]
  const professionRoutes: MetadataRoute.Sitemap = domains.map((domain) => ({
    url: `${baseUrl}/profession/${domain}`,
    lastModified: new Date(),
    changeFrequency: 'weekly',
    priority: 0.75,
  }))

  let dynamicRoutes: MetadataRoute.Sitemap = []

  try {
    const supabase = await createAdminClient()

    // 3. Fetch dynamic hiring posts
    const { data: posts } = await supabase
      .from('hiring_posts')
      .select('id, updated_at')
      .eq('status', 'open')
      .limit(500)

    if (posts) {
      posts.forEach((post) => {
        dynamicRoutes.push({
          url: `${baseUrl}/client-reach/${post.id}`,
          lastModified: post.updated_at ? new Date(post.updated_at) : new Date(),
          changeFrequency: 'daily',
          priority: 0.7,
        })
      })
    }

    // 4. Fetch dynamic developer profiles
    const { data: users } = await supabase
      .from('users')
      .select('id, updated_at')
      .eq('is_active', true)
      .eq('is_suspended', false)
      .limit(500)

    if (users) {
      users.forEach((user) => {
        dynamicRoutes.push({
          url: `${baseUrl}/profile/${user.id}`,
          lastModified: user.updated_at ? new Date(user.updated_at) : new Date(),
          changeFrequency: 'weekly',
          priority: 0.65,
        })
      })
    }

    // 5. Fetch dynamic user projects
    const { data: projects } = await supabase
      .from('projects')
      .select('id, updated_at')
      .limit(500)

    if (projects) {
      projects.forEach((proj) => {
        dynamicRoutes.push({
          url: `${baseUrl}/projects/${proj.id}`,
          lastModified: proj.updated_at ? new Date(proj.updated_at) : new Date(),
          changeFrequency: 'weekly',
          priority: 0.6,
        })
      })
    }
  } catch (err) {
    console.error('Failed to generate dynamic sitemap routes:', err)
  }

  return [...staticRoutes, ...professionRoutes, ...dynamicRoutes]
}
