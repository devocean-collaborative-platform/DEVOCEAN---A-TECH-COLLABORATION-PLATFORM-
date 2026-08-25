'use client'

import React, { useState, useRef } from 'react'
import { UploadCloud, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import imageCompression from 'browser-image-compression'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export interface UploadResult {
  url: string
  key: string
  name: string
  size: number
}

interface UploadThingOptions {
  onUploadBegin?: () => void
  onClientUploadComplete?: (results: UploadResult[]) => void
  onUploadError?: (error: Error) => void
}

// ─────────────────────────────────────────────────────────────────────────────
// Compression Config per Endpoint
//
// These targets are applied BEFORE the file hits the network.
// EXIF stripping is handled automatically by browser-image-compression.
// GIFs are excluded — compression breaks animation frames.
// Non-image files (PDF, DOCX, etc.) are always passed through unchanged.
// ─────────────────────────────────────────────────────────────────────────────

interface CompressionConfig {
  maxSizeMB: number      // Target max output size in megabytes
  maxWidthOrHeight: number // Target max dimension in pixels (aspect ratio preserved)
}

const COMPRESSION_CONFIG: Record<string, CompressionConfig> = {
  avatarUploader:             { maxSizeMB: 0.08, maxWidthOrHeight: 512  },
  opinionImageUploader:       { maxSizeMB: 0.35, maxWidthOrHeight: 1600 },
  imageUploader:              { maxSizeMB: 0.35, maxWidthOrHeight: 1600 },
  feedbackAttachmentUploader: { maxSizeMB: 0.2,  maxWidthOrHeight: 1200 },
  messageAttachmentUploader:  { maxSizeMB: 0.3,  maxWidthOrHeight: 1600 },
}

// ─────────────────────────────────────────────────────────────────────────────
// Client-Side Compression
//
// Runs entirely in the browser — no server bandwidth used for raw files.
// Skips GIFs (animation would break) and non-image files (PDFs, DOCX, etc.)
// ─────────────────────────────────────────────────────────────────────────────

async function compressIfImage(file: File, endpoint: string): Promise<File> {
  // Only compress raster images — skip GIF (animation) and non-images
  const isCompressibleImage =
    file.type.startsWith('image/') && file.type !== 'image/gif'

  if (!isCompressibleImage) {
    return file
  }

  const config = COMPRESSION_CONFIG[endpoint] ?? COMPRESSION_CONFIG.imageUploader

  try {
    const originalSizeMB = file.size / 1024 / 1024

    const compressed = await imageCompression(file, {
      maxSizeMB: config.maxSizeMB,
      maxWidthOrHeight: config.maxWidthOrHeight,
      // WebP is materially smaller than JPEG/PNG at this quality, while the
      // dimension cap preserves crisp detail at the sizes used in the app.
      initialQuality: 0.82,
      useWebWorker: true,       // Non-blocking — UI never freezes
      preserveExif: false,  // ✅ EXIF stripped: removes GPS coords, camera model, etc.
      fileType: 'image/webp',
    })

    console.log(
      `[compressIfImage] ${endpoint}: ${originalSizeMB.toFixed(2)}MB → ${(compressed.size / 1024 / 1024).toFixed(2)}MB`
    )

    // Match the filename extension to the converted MIME type for R2/CDN.
    const webpName = file.name.replace(/\.[^.]+$/, '') + '.webp'
    return new File([compressed], webpName, { type: compressed.type })
  } catch (err) {
    // Compression failed — fall back to original file (server checks will still run)
    console.warn('[compressIfImage] Compression failed, using original file:', err)
    return file
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Core Upload Helper
//
// Flow: compress (browser) → POST to /api/media/direct (server validates + uploads to R2)
// ─────────────────────────────────────────────────────────────────────────────

async function uploadFileToR2(file: File, endpoint: string): Promise<UploadResult> {
  // Step 1: Compress in browser (EXIF stripped, dimensions reduced, size reduced)
  const processedFile = await compressIfImage(file, endpoint)

  // Step 2: Send compressed file to the hardened backend route
  const formData = new FormData()
  formData.append('file', processedFile)
  formData.append('endpoint', endpoint)

  const res = await fetch('/api/media/direct', {
    method: 'POST',
    body: formData,
  })

  if (!res.ok) {
    let msg = `Failed to upload file (${res.status})`
    try {
      const data = await res.json()
      if (data?.error) msg = data.error
    } catch {}
    console.error('[uploadFileToR2] Server error:', msg)
    throw new Error(msg)
  }

  const { url, key } = await res.json()

  if (!url || !key) {
    throw new Error('Server returned invalid upload response')
  }

  return { url, key, name: processedFile.name, size: processedFile.size }
}

// ─────────────────────────────────────────────────────────────────────────────
// useUploadThing Hook
// ─────────────────────────────────────────────────────────────────────────────

export function useUploadThing(endpoint: string, options?: UploadThingOptions) {
  const [isUploading, setIsUploading] = useState(false)

  const startUpload = async (files: File[]): Promise<UploadResult[]> => {
    setIsUploading(true)
    options?.onUploadBegin?.()

    try {
      const results: UploadResult[] = []
      for (const file of files) {
        const result = await uploadFileToR2(file, endpoint)
        results.push(result)
      }
      options?.onClientUploadComplete?.(results)
      return results
    } catch (error: any) {
      const err = error instanceof Error ? error : new Error(String(error))
      options?.onUploadError?.(err)
      toast.error(err.message || 'Upload failed')
      throw err
    } finally {
      setIsUploading(false)
    }
  }

  return { startUpload, isUploading }
}

// ─────────────────────────────────────────────────────────────────────────────
// UploadDropzone Component
// ─────────────────────────────────────────────────────────────────────────────

interface UploadDropzoneProps {
  endpoint: string
  onClientUploadComplete?: (results: UploadResult[]) => void
  onUploadError?: (error: Error) => void
  onUploadBegin?: () => void
  appearance?: {
    container?: string
    button?: string
    label?: string
    allowedContent?: string
  }
  content?: {
    label?: (opts: { ready: boolean; isUploading: boolean }) => React.ReactNode
  }
}

export function UploadDropzone({
  endpoint,
  onClientUploadComplete,
  onUploadError,
  onUploadBegin,
  appearance,
  content,
}: UploadDropzoneProps) {
  const { startUpload, isUploading } = useUploadThing(endpoint, {
    onClientUploadComplete,
    onUploadError,
    onUploadBegin,
  })

  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await startUpload(Array.from(e.target.files))
      // Reset input so the same file can be re-uploaded
      e.target.value = ''
    }
  }

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await startUpload(Array.from(e.dataTransfer.files))
    }
  }

  return (
    <div
      className={appearance?.container ?? 'w-full h-full p-0 border-none bg-transparent'}
      onDrop={handleDrop}
      onDragOver={(e) => e.preventDefault()}
    >
      <input
        type="file"
        className="hidden"
        ref={fileInputRef}
        onChange={handleFileChange}
        multiple
        accept="image/*"
      />
      <div
        onClick={() => !isUploading && fileInputRef.current?.click()}
        className="w-full h-full cursor-pointer flex flex-col items-center justify-center"
      >
        {content?.label?.({ ready: true, isUploading }) ?? (
          <div className="flex flex-col items-center justify-center gap-2">
            {isUploading ? (
              <>
                <Loader2 className="w-7 h-7 text-white/50 animate-spin" />
                <div className="text-[14px] text-gray-400">Compressing & uploading...</div>
              </>
            ) : (
              <>
                <UploadCloud className="w-8 h-8 text-white/50 mb-1" />
                <div className="text-[15px] text-gray-400">Drop file or click to browse</div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// UploadButton Component
// ─────────────────────────────────────────────────────────────────────────────

interface UploadButtonProps {
  endpoint: string
  onClientUploadComplete?: (results: UploadResult[]) => void
  onUploadError?: (error: Error) => void
  onUploadBegin?: () => void
  appearance?: {
    button?: string
    allowedContent?: string
  }
  content?: {
    button?: (opts: { ready: boolean }) => React.ReactNode
    allowedContent?: string
  }
}

export function UploadButton({
  endpoint,
  onClientUploadComplete,
  onUploadError,
  onUploadBegin,
  appearance,
  content,
}: UploadButtonProps) {
  const { startUpload, isUploading } = useUploadThing(endpoint, {
    onClientUploadComplete,
    onUploadError,
    onUploadBegin,
  })

  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      await startUpload(Array.from(e.target.files))
      e.target.value = ''
    }
  }

  return (
    <div>
      <input
        type="file"
        className="hidden"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*"
      />
      <button
        type="button"
        onClick={() => !isUploading && fileInputRef.current?.click()}
        className={appearance?.button ?? 'px-4 py-2 bg-brand-purple text-white rounded-md text-sm transition-all hover:bg-brand-purple/80 disabled:opacity-50'}
        disabled={isUploading}
      >
        {isUploading ? (
          <span className="flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            Compressing...
          </span>
        ) : (
          content?.button?.({ ready: true }) ?? 'Upload'
        )}
      </button>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Standalone uploadFiles Helper
// ─────────────────────────────────────────────────────────────────────────────

export async function uploadFiles(endpoint: string, files: File[]): Promise<UploadResult[]> {
  const results: UploadResult[] = []
  for (const file of files) {
    const result = await uploadFileToR2(file, endpoint)
    results.push(result)
  }
  return results
}
