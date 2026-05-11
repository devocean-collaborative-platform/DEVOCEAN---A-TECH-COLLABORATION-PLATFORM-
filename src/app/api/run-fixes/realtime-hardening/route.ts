// ⛔ DISABLED — temporary maintenance route removed for security.

import { NextResponse } from 'next/server'

export async function GET() {
  return NextResponse.json(
    { error: 'This route has been permanently disabled.' },
    { status: 410 }
  )
}
