import { auth } from '@clerk/nextjs/server'
import { NextResponse } from 'next/server'
import { getSupabaseUserId, unauthorizedResponse } from '@/lib/auth'
import { getRepoContext, ghHeaders, verifyMembership } from '@/lib/github/workspaceGithub'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export async function GET(request: Request, { params }: { params: Promise<{ workspaceId: string }> }) {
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
    
    const supabase = await createClient()

    // Fetch branch assignments
    const { data: assignments } = await supabase
      .from('github_branch_assignments')
      .select(`
        id, workspace_id, repo_name, branch_name, assigned_user_id, created_at,
        users ( full_name, avatar_url )
      `)
      .eq('workspace_id', workspaceId)
      .eq('repo_name', context.repo)

    // Fetch branches
    const branchesRes = await fetch(`${base}/branches?per_page=20`, { headers, cache: 'no-store' })
    if (!branchesRes.ok) return NextResponse.json({ error: 'Failed to fetch branches' }, { status: 502 })
    
    const branchesData = await branchesRes.json()
    
    // Fetch commit details for each branch to get message and author
    const branches = await Promise.all(branchesData.map(async (branch: any) => {
      const assignmentRecord = assignments?.find(a => a.branch_name === branch.name)
      const assignment: any = assignmentRecord ? {
        id: assignmentRecord.id,
        workspace_id: assignmentRecord.workspace_id,
        repo_name: assignmentRecord.repo_name,
        branch_name: assignmentRecord.branch_name,
        assigned_user_id: assignmentRecord.assigned_user_id,
        assigned_user_name: Array.isArray(assignmentRecord.users) ? assignmentRecord.users[0]?.full_name : (assignmentRecord.users as any)?.full_name,
        assigned_user_avatar: Array.isArray(assignmentRecord.users) ? assignmentRecord.users[0]?.avatar_url : (assignmentRecord.users as any)?.avatar_url,
        created_at: assignmentRecord.created_at
      } : undefined

      try {
        const commitRes = await fetch(branch.commit.url, { headers, cache: 'no-store' })
        if (commitRes.ok) {
          const commitData = await commitRes.json()
          return {
            name: branch.name,
            protected: branch.protected,
            last_commit_sha: branch.commit.sha,
            last_commit_message: commitData.commit.message,
            last_commit_author: commitData.commit.author.name || commitData.author?.login || 'Unknown',
            last_commit_avatar: commitData.author?.avatar_url,
            last_commit_date: commitData.commit.author.date,
            html_url: `https://github.com/${context.owner}/${context.repo}/tree/${branch.name}`,
            assignment
          }
        }
      } catch (err) {
        // fallback if commit fetch fails
      }
      return {
        name: branch.name,
        protected: branch.protected,
        last_commit_sha: branch.commit.sha,
        last_commit_message: '',
        last_commit_author: 'Unknown',
        last_commit_date: new Date().toISOString(),
        html_url: `https://github.com/${context.owner}/${context.repo}/tree/${branch.name}`,
        assignment
      }
    }))

    return NextResponse.json(branches)
  } catch (error) {
    console.error('Error fetching branches:', error)
    return NextResponse.json({ error: 'Unable to load repository branches' }, { status: 502 })
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ workspaceId: string }> }) {
  try {
    const { workspaceId } = await params
    const { userId: clerkId } = await auth()
    if (!clerkId) return unauthorizedResponse()
    
    const userId = await getSupabaseUserId(clerkId)
    if (!userId || !(await verifyMembership(workspaceId, userId))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await request.json()
    const { branchName, baseBranch, assigneeId } = body

    if (!branchName || !baseBranch) {
      return NextResponse.json({ error: 'Branch name and base branch are required' }, { status: 400 })
    }

    const context = await getRepoContext(workspaceId)
    const base = `https://api.github.com/repos/${context.owner}/${context.repo}`
    const headers = ghHeaders(context.token)

    // Get the SHA of the base branch
    const baseBranchRes = await fetch(`${base}/git/ref/heads/${baseBranch}`, { headers })
    if (!baseBranchRes.ok) {
      return NextResponse.json({ error: 'Base branch not found' }, { status: 404 })
    }
    const baseBranchData = await baseBranchRes.json()
    const sha = baseBranchData.object.sha

    // Create the new branch
    const createBranchRes = await fetch(`${base}/git/refs`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ref: `refs/heads/${branchName}`,
        sha
      })
    })

    if (!createBranchRes.ok) {
      const errorData = await createBranchRes.json()
      return NextResponse.json({ error: errorData.message || 'Failed to create branch' }, { status: 502 })
    }

    const branchData = await createBranchRes.json()

    // Assign member if provided
    if (assigneeId) {
      const supabase = await createClient()
      const { error: assignmentError } = await supabase
        .from('github_branch_assignments')
        .insert({
          workspace_id: workspaceId,
          repo_name: context.repo,
          branch_name: branchName,
          assigned_user_id: assigneeId
        })
        
      if (assignmentError) {
        console.error('Failed to assign user to branch:', assignmentError)
        // We don't fail the branch creation, just log it.
      }
    }

    return NextResponse.json({ success: true, ref: branchData.ref })
  } catch (error) {
    console.error('Error creating branch:', error)
    return NextResponse.json({ error: 'Unable to create branch' }, { status: 500 })
  }
}
