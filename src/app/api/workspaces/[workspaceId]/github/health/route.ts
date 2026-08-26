import { auth } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { getRepoContext, ghHeaders, verifyMembership } from '@/lib/github/workspaceGithub'

export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ workspaceId: string }> }) {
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
    const repoRes = await fetch(base, { headers, cache: 'no-store' })
    if (!repoRes.ok) return NextResponse.json({ error: 'Repository is not accessible' }, { status: 502 })
    const repo = await repoRes.json()
    const [issuesRes, runsRes, protectionRes] = await Promise.all([
      fetch(`${base}/issues?state=open&per_page=100`, { headers, cache: 'no-store' }),
      fetch(`${base}/actions/runs?per_page=1`, { headers, cache: 'no-store' }),
      fetch(`${base}/branches/${encodeURIComponent(repo.default_branch)}/protection`, { headers, cache: 'no-store' }),
    ])

    const runs = runsRes.ok ? await runsRes.json() : null
    const issues = issuesRes.ok ? await issuesRes.json() : []
    const protection = protectionRes.ok ? await protectionRes.json() : null
    const latestRun = runs?.workflow_runs?.[0]

    return NextResponse.json({
      repo: `${context.owner}/${context.repo}`,
      repoUrl: repo.html_url,
      defaultBranch: repo?.default_branch ?? 'main',
      openIssues: Array.isArray(issues) ? issues.filter(issue => !issue.pull_request).length : 0,
      checks: latestRun ? { status: latestRun.status, conclusion: latestRun.conclusion, url: latestRun.html_url, name: latestRun.name } : null,
      branchProtection: protectionRes.ok,
      requiredChecks: protection?.required_status_checks?.contexts ?? [],
      branchRulesUrl: `${repo.html_url}/settings/branches`,
      issuesUrl: `${repo.html_url}/issues`,
    })
  } catch (error) {
    return NextResponse.json({ error: 'Unable to load repository health' }, { status: 502 })
  }
}
