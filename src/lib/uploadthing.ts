import { createUploadthing, type FileRouter } from 'uploadthing/next'
import { auth } from '@clerk/nextjs/server'

const f = createUploadthing({
  errorFormatter: (err) => {
    console.error("[UploadThing Server Error]:", err);
    return {
      message: err.message,
      // In v7, we can include more info if needed, but keeping it simple for now
    };
  },
})

export const ourFileRouter = {
  imageUploader: f({
    image: {
      maxFileSize: '8MB',
      maxFileCount: 1,
    },
  })
    .middleware(async () => {
      const { userId } = await auth()
      if (!userId) throw new Error('Unauthorized')
      return { userId }
    })
    .onUploadComplete(async ({ metadata, file }) => {
      console.log('Upload complete for userId:', metadata.userId)
      console.log('File URL:', file.url)
      return { uploadedBy: metadata.userId, url: file.url }
    }),

  opinionImageUploader: f({
    image: {
      maxFileSize: '4MB',
      maxFileCount: 4,
    },
  })
    .middleware(async () => {
      try {
        const { userId } = await auth()
        
        if (!userId) {
          console.error('[UploadThing] Auth failed - No userId found')
          throw new Error('Unauthorized')
        }
        
        return { userId }
      } catch (error) {
        console.error('[UploadThing] Middleware Error:', error)
        throw error
      }
    })
    .onUploadComplete(async ({ metadata, file }) => {
      console.log('[UploadThing] Upload complete - URL:', file.url)
      return { uploadedBy: metadata.userId, url: file.url }
    }),

  avatarUploader: f({
    image: {
      maxFileSize: '4MB',
      maxFileCount: 1,
    },
  })
    .middleware(async () => {
      const { userId } = await auth()
      if (!userId) throw new Error('Unauthorized')
      return { userId }
    })
    .onUploadComplete(async ({ metadata, file }) => {
      return { uploadedBy: metadata.userId, url: file.url }
    }),

  feedbackAttachmentUploader: f({
    image: {
      maxFileSize: '4MB',
      maxFileCount: 1,
    },
  })
    .middleware(async () => {
      const { userId } = await auth()
      if (!userId) throw new Error('Unauthorized')
      return { userId }
    })
    .onUploadComplete(async ({ metadata, file }) => {
      console.log('[UploadThing] Feedback attachment uploaded:', file.url)
      return { uploadedBy: metadata.userId, url: file.url }
    }),
} satisfies FileRouter

export type OurFileRouter = typeof ourFileRouter

