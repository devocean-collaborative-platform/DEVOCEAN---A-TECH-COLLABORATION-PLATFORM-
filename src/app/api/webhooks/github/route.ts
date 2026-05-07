import { createClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'crypto';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://dummy.supabase.co',
  process.env.SUPABASE_SERVICE_ROLE_KEY || 'dummy'
);

const GITHUB_GRAPHQL_API = 'https://api.github.com/graphql';

/** Verify the X-Hub-Signature-256 header to ensure the request is from GitHub */
async function verifySignature(req: NextRequest, body: string): Promise<boolean> {
  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  if (!secret) return false;

  const signature = req.headers.get('x-hub-signature-256');
  if (!signature) return false;

  const expectedSig = 'sha256=' + createHmac('sha256', secret).update(body).digest('hex');
  try {
    return timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig));
  } catch {
    return false;
  }
}

/** Fetch fresh GitHub metrics via GraphQL and write to Supabase */
async function resyncGithubMetrics(githubUsername: string, DEVOCEANUserId: string): Promise<void> {
  const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
  if (!GITHUB_TOKEN) throw new Error('GITHUB_TOKEN not configured');

  const query = `
    query($username: String!) {
      user(login: $username) {
        contributionsCollection {
          contributionCalendar {
            totalContributions
          }
        }
        repositories(first: 100, ownerAffiliations: OWNER) {
          nodes {
            stargazerCount
          }
        }
      }
    }
  `;

  const res = await fetch(GITHUB_GRAPHQL_API, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${GITHUB_TOKEN}`,
      'Content-Type': 'application/json',
      'User-Agent': 'DEVOCEAN-Trust-Engine'
    },
    body: JSON.stringify({ query, variables: { username: githubUsername } })
  });

  if (!res.ok) throw new Error(`GitHub GraphQL error: ${res.status}`);
  const result = await res.json();
  if (result.errors) throw new Error(JSON.stringify(result.errors));

  const userData = result.data.user;
  const totalContributions: number = userData.contributionsCollection.contributionCalendar.totalContributions;
  const totalStars: number = userData.repositories.nodes.reduce((acc: number, r: any) => acc + (r.stargazerCount || 0), 0);

  const { error } = await supabase
    .from('users')
    .update({
      github_stars: totalStars,
      github_contributions: totalContributions,
      github_verified: true,
      updated_at: new Date().toISOString()
    })
    .eq('id', DEVOCEANUserId);

  if (error) throw new Error(`Supabase update error: ${error.message}`);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.text();

    // --- Security: Verify signature ---
    const valid = await verifySignature(req, body);
    if (!valid) {
      return NextResponse.json({ error: 'Unauthorized — invalid signature' }, { status: 401 });
    }

    const event = req.headers.get('x-github-event');
    const payload = JSON.parse(body);

    // We only care about star events
    if (event !== 'star') {
      return NextResponse.json({ skipped: true, reason: `Event '${event}' not handled` }, { status: 200 });
    }

    // Extract the repository owner's GitHub username
    const githubLogin: string | undefined = payload?.repository?.owner?.login;
    if (!githubLogin) {
      return NextResponse.json({ error: 'No repository owner found in payload' }, { status: 400 });
    }

    // Find the matching DEVOCEAN user
    const { data: user, error: lookupError } = await supabase
      .from('users')
      .select('id, github_username')
      .ilike('github_username', githubLogin)
      .single();

    if (lookupError || !user) {
      // No DEVOCEAN user linked to this GitHub account — safe to ignore
      return NextResponse.json({ skipped: true, reason: 'No linked DEVOCEAN user found' }, { status: 200 });
    }

    // Trigger the re-sync
    await resyncGithubMetrics(user.github_username, user.id);

    return NextResponse.json({ success: true, synced: user.id });
  } catch (err: any) {
    console.error('[GitHub Webhook] Error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

