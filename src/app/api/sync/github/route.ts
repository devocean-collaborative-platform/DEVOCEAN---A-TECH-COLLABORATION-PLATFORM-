import { createAdminClient } from '@/lib/supabase/server';
import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

const GITHUB_GRAPHQL_API = 'https://api.github.com/graphql';

export async function POST(req: Request) {
  try {
    const { userId } = await auth();
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const { githubUsername } = body;
    
    if (!githubUsername) {
      return NextResponse.json({ error: 'GitHub username is required' }, { status: 400 });
    }

    const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
    
    if (!GITHUB_TOKEN) {
      console.error('[GitHub Sync] GITHUB_TOKEN is missing in environment variables');
      return NextResponse.json({ 
        error: 'Server Configuration Error: GITHUB_TOKEN is missing.' 
      }, { status: 500 });
    }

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

    const response = await fetch(GITHUB_GRAPHQL_API, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${GITHUB_TOKEN}`,
        'Content-Type': 'application/json',
        'User-Agent': 'DEVOCEAN-Trust-Engine'
      },
      body: JSON.stringify({
        query,
        variables: { username: githubUsername }
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('[GitHub Sync] GitHub API error:', response.status, errorText);
      return NextResponse.json({ error: `GitHub API responded with ${response.status}` }, { status: response.status });
    }

    const result = await response.json();
    
    if (result.errors) {
      console.error('[GitHub Sync] GraphQL Errors:', result.errors);
      if (result.errors[0]?.type === 'NOT_FOUND') {
        return NextResponse.json({ error: 'GitHub user not found' }, { status: 404 });
      }
      return NextResponse.json({ error: result.errors[0]?.message || 'GitHub API error' }, { status: 400 });
    }

    const userData = result.data?.user;
    if (!userData) {
      return NextResponse.json({ error: 'GitHub user data not found in response' }, { status: 404 });
    }

    const totalContributions = userData.contributionsCollection?.contributionCalendar?.totalContributions || 0;
    const totalStars = userData.repositories?.nodes?.reduce((acc: number, repo: any) => acc + (repo.stargazerCount || 0), 0) || 0;

    // 2. Update Supabase
    const supabase = await createAdminClient();
    const { error: updateError } = await supabase
      .from('users')
      .update({
        github_username: githubUsername,
        github_stars: totalStars,
        github_contributions: totalContributions,
        github_verified: true,
        // Letting the DB trigger handle updated_at to avoid conflicts
      })
      .eq('clerk_id', userId);

    if (updateError) {
      console.error('[GitHub Sync] Supabase update failure:', {
        message: updateError.message,
        details: updateError.details,
        hint: updateError.hint,
        code: updateError.code,
        userId: userId
      });
      
      return NextResponse.json({ 
        error: 'Failed to update profile', 
        details: updateError.message,
        hint: updateError.hint,
        code: updateError.code 
      }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      data: {
        username: githubUsername,
        stars: totalStars,
        contributions: totalContributions
      }
    });

  } catch (error) {
    console.error('[GitHub Sync] Critical internal error:', error);
    return NextResponse.json({ 
      error: 'Internal server error during synchronization',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}


