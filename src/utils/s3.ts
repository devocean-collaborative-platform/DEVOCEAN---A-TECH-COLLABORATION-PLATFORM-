import { S3Client } from '@aws-sdk/client-s3'

// Lazy-init so missing vars don't crash the module during static analysis
function createS3Client() {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim()
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim()
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim()

  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error(
      `Missing R2 credentials. Make sure CLOUDFLARE_ACCOUNT_ID, R2_ACCESS_KEY_ID, and R2_SECRET_ACCESS_KEY are set.`
    )
  }

  return new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
    forcePathStyle: false,
  })
}

let _s3: S3Client | null = null

export function getS3Client(): S3Client {
  if (!_s3) {
    _s3 = createS3Client()
  }
  return _s3
}

// Keep named exports for backward compat
export const s3 = new Proxy({} as S3Client, {
  get(_target, prop) {
    return getS3Client()[prop as keyof S3Client]
  },
})

export const BUCKET_NAME = process.env.R2_BUCKET_NAME?.trim() ?? 'devocean-project'
export const PUBLIC_URL = process.env.R2_PUBLIC_URL?.trim() ?? 'https://pub-704baad532b042b4b32da23d15925010.r2.dev'
