import { createRouteHandler } from 'uploadthing/next'
import { ourFileRouter } from '@/lib/uploadthing'

export const runtime = 'nodejs'
export const preferredRegion = 'auto'

export const { GET, POST } = createRouteHandler({
  router: ourFileRouter,
  // config: { ... } // Optional configuration for v7
})

