// ⛔ THIS ROUTE HAS BEEN PERMANENTLY DISABLED.
// All fixes have been applied via SQL migrations.
// Leaving this file here to avoid 404 breaking any bookmarks, but it returns 410 Gone.

import { NextResponse } from 'next/server'

export async function GET() {
  return NextResponse.json(
    { error: 'This maintenance route has been permanently disabled.' },
    { status: 410 }
  )
}
