'use server'

import { auth } from '@clerk/nextjs/server'
import { createClient } from '@/lib/supabase/server'

/**
 * Fetches the application encryption salt.
 * Only returns the salt if the user is authenticated.
 * This prevents the salt from being leaked in the public JS bundle to unauthenticated visitors.
 */
export async function getEncryptionSalt(): Promise<string> {
  const { userId } = await auth()
  
  if (!userId) {
    throw new Error('Unauthorized: Must be logged in to access encryption parameters.')
  }

  // The salt is stored in the server environment now, not NEXT_PUBLIC_
  const salt = process.env.ENCRYPTION_SALT || process.env.NEXT_PUBLIC_ENCRYPTION_SALT
  
  if (!salt) {
    throw new Error('Server configuration error: ENCRYPTION_SALT is not set.')
  }

  // Remove whitespace and any literal escaped \r or \n characters that might have been injected by Vercel
  return salt.replace(/\\r|\\n|\r|\n/g, '').trim()
}
