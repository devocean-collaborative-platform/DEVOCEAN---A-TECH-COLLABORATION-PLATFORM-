'use client'

import React, { useState, useRef } from 'react'
import { UploadCloud, Loader2 } from 'lucide-react'
import { toast } from 'sonner'

// ─── Types ───────────────────────────────────────────────────────────────────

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

// ─── Core upload helper ───────────────────────────────────────────────────────

async function uploadFileToR2(
  file: File,
  endpoint: string
): Promise<UploadResult> {
  // Step 1: Get presigned URL from our API
  const res = await fetch('/api/upload/presigned', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      filename: file.name,
      contentType: file.type,
      endpoint,
      fileSize: file.size,
    }),
  })

  if (!res.ok) {
    let msg = `Failed to get upload URL (${res.status})`
    try {
      const data = await res.json()
      if (data?.error) msg = data.error
    } catch {}
    throw new Error(msg)
  }

  const { presignedUrl, url, key } = await res.json()

  if (!presignedUrl || !url) {
    throw new Error('Server returned invalid upload URL')
  }

  // Step 2: PUT file directly to R2 using the presigned URL
  console.log(`[uploadFileToR2] Starting upload to R2...`)
  const uploadRes = await fetch(presignedUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
    body: file,
    mode: 'cors',
  })

  if (!uploadRes.ok) {
    const errorText = await uploadRes.text().catch(() => 'Unknown error')
    console.error('[uploadFileToR2] Storage error:', errorText)
    throw new Error(`Upload to storage failed (${uploadRes.status}). ${errorText.includes('CORS') ? 'Check R2 CORS settings.' : ''}`)
  }

  return { url, key, name: file.name, size: file.size }
}

// ─── useUploadThing hook ──────────────────────────────────────────────────────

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

// ─── UploadDropzone ───────────────────────────────────────────────────────────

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
                <div className="text-[14px] text-gray-400">Uploading...</div>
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

// ─── UploadButton ─────────────────────────────────────────────────────────────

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
            Uploading...
          </span>
        ) : (
          content?.button?.({ ready: true }) ?? 'Upload'
        )}
      </button>
    </div>
  )
}

// ─── Standalone uploadFiles helper ───────────────────────────────────────────

export async function uploadFiles(endpoint: string, files: File[]): Promise<UploadResult[]> {
  const results: UploadResult[] = []
  for (const file of files) {
    const result = await uploadFileToR2(file, endpoint)
    results.push(result)
  }
  return results
}
