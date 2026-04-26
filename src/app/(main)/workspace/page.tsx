import { redirect } from 'next/navigation'

/**
 * /workspace index route.
 * Redirects to /active-team which is the main dashboard for team workspaces.
 */
export default function WorkspaceIndexPage() {
  redirect('/active-team')
}

