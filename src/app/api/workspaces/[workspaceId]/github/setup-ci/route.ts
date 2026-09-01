import { auth } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { getRepoContext, ghHeaders, verifyMembership } from '@/lib/github/workspaceGithub'

export const dynamic = 'force-dynamic'

const CI_YML_CONTENT = `name: CI Check

on:
  push:
    branches: [ "main" ]
  pull_request:
    branches: [ "main" ]

jobs:
  build:
    runs-on: ubuntu-latest

    steps:
    - name: Checkout repository
      uses: actions/checkout@v4

    - name: Setup Node.js
      uses: actions/setup-node@v4
      with:
        node-version: '20'
        cache: 'npm'

    - name: Install dependencies
      run: npm ci

    - name: Build project
      run: npm run build
`

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    const { workspaceId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()

    const userId = await getSupabaseUserId(clerkId)
    if (!userId || !(await verifyMembership(workspaceId, userId))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const context = await getRepoContext(workspaceId)
    const base = `https://api.github.com/repos/${context.owner}/${context.repo}`
    const headers = ghHeaders(context.token)
    const filePath = '.github/workflows/ci.yml'
    const fileUrl = `${base}/contents/${filePath}`

    // Check if the file already exists (need its SHA to update it)
    let sha: string | undefined
    const existingRes = await fetch(fileUrl, { headers, cache: 'no-store' })
    if (existingRes.ok) {
      const existing = await existingRes.json()
      sha = existing.sha
    }

    // Commit the file via GitHub Contents API
    const body: Record<string, string> = {
      message: 'Add GitHub Actions CI workflow via Devocean',
      content: Buffer.from(CI_YML_CONTENT).toString('base64'),
    }
    if (sha) body.sha = sha // required for updates

    const commitRes = await fetch(fileUrl, {
      method: 'PUT',
      headers,
      body: JSON.stringify(body),
    })

    if (!commitRes.ok) {
      const err = await commitRes.json().catch(() => ({}))
      return NextResponse.json(
        { error: err?.message ?? 'Failed to commit CI workflow' },
        { status: commitRes.status }
      )
    }

    const result = await commitRes.json()
    return NextResponse.json({
      success: true,
      url: result.content?.html_url,
    })
  } catch (error) {
    const message = typeof error === 'string' ? error : 'Failed to set up CI'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
