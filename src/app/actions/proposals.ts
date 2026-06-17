"use server";

import { auth } from "@clerk/nextjs/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { getServerUserRole, getServerUserId } from "@/lib/auth-utils";

interface SubmitProposalParams {
  post_id: string;
  expertise_summary: string;
  what_i_will_build: string;
  relevant_experience?: string;
  timeline_days: number;
  tech_stack_for_this?: string[];
  budget_expectation?: number;
  budget_currency?: string;
  budget_notes?: string;
}

export async function submitProposal(params: SubmitProposalParams) {
  const { userId: clerkId } = await auth();
  
  if (!clerkId) {
    return { error: "Authentication failed. Please log in again." };
  }

  const dbUserId = await getServerUserId();
  if (!dbUserId) {
    return { error: "Your user record was not found in our database. Please ensure you have completed the onboarding process at /onboarding." };
  }

  const role = await getServerUserRole();
  if (role !== "developer" && role !== "admin") {
    return { error: `Access denied. Your account role is '${role || 'unassigned'}', but only developers can submit proposals. If you are a developer, please update your profile settings.` };
  }

  // Validate required inputs securely
  if (!params.expertise_summary || params.expertise_summary.length < 50 || params.expertise_summary.length > 500) {
    return { error: "Expertise summary must be between 50 and 500 characters." };
  }
  if (!params.what_i_will_build || params.what_i_will_build.length < 50 || params.what_i_will_build.length > 2000) {
    return { error: "What I will build must be between 50 and 2000 characters." };
  }
  if (!params.timeline_days || params.timeline_days < 1 || params.timeline_days > 730) {
    return { error: "Timeline must be between 1 and 730 days." };
  }

  const supabase = await createAdminClient();

  // ─────────────────────────────────────────────────────────────
  // STRICT FREE-TIER LIMIT: max 10 proposals per calendar month
  // ─────────────────────────────────────────────────────────────
  const { data: devProfile, error: profileFetchErr } = await supabase
    .from('users')
    .select('developer_plan, proposals_submitted_this_month, proposals_month_reset_at')
    .eq('id', dbUserId)
    .single();

  if (profileFetchErr || !devProfile) {
    return { error: "Failed to verify your account status. Please try again." };
  }

  const FREE_PROPOSAL_LIMIT = 10;
  const isProMember = devProfile.developer_plan === 'developer_pro';

  if (!isProMember) {
    // Calculate start of current calendar month in UTC
    const now = new Date();
    const currentMonthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const storedResetAt = new Date(devProfile.proposals_month_reset_at || 0);

    let usedThisMonth: number = devProfile.proposals_submitted_this_month || 0;

    // If the stored reset is before the current month, reset counter
    if (storedResetAt < currentMonthStart) {
      await supabase
        .from('users')
        .update({
          proposals_submitted_this_month: 0,
          proposals_month_reset_at: currentMonthStart.toISOString(),
        })
        .eq('id', dbUserId);
      usedThisMonth = 0;
    }

    // Enforce the hard limit
    if (usedThisMonth >= FREE_PROPOSAL_LIMIT) {
      const nextMonthDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
      const daysLeft = Math.ceil((nextMonthDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      return {
        error: `You've used all ${FREE_PROPOSAL_LIMIT} free proposal submissions for this month. Your limit resets in ${daysLeft} day${daysLeft !== 1 ? 's' : ''}. Upgrade to Developer Pro for unlimited submissions.`,
        errorCode: 'PROPOSAL_LIMIT_REACHED',
      };
    }
  }
  // ─────────────────────────────────────────────────────────────

  // 1. Enforce 50-proposal limit per post.
  const { data: post, error: postError } = await supabase
    .from("hiring_posts")
    .select("proposal_count, status")
    .eq("id", params.post_id)
    .single();

  if (postError || !post) {
    return { error: "Hiring post not found." };
  }

  if (post.status !== "open") {
    return { error: "This post is no longer accepting proposals." };
  }

  if (post.proposal_count >= 50) {
    return { error: "This post has reached its maximum limit of 50 proposals." };
  }

  // 2. Insert the proposal
  const { error } = await supabase
    .from("developer_proposals")
    .insert({
      post_id: params.post_id,
      developer_id: dbUserId,
      expertise_summary: params.expertise_summary,
      what_i_will_build: params.what_i_will_build,
      relevant_experience: params.relevant_experience || null,
      timeline_days: params.timeline_days,
      tech_stack_for_this: params.tech_stack_for_this || [],
      budget_expectation: params.budget_expectation || null,
      budget_currency: params.budget_currency || "INR",
      budget_notes: params.budget_notes || null,
      status: "submitted",
    });

  if (error) {
    console.error("Error submitting proposal:", error);
    if (error.code === '23505') {
       return { error: "You have already submitted a proposal for this post." };
    }
    return { error: `Failed to submit proposal: ${error.message}` };
  }

  // 3. Increment monthly counter for free-tier developers
  if (!isProMember) {
    const currentUsed: number = devProfile.proposals_submitted_this_month || 0;
    await supabase
      .from('users')
      .update({ proposals_submitted_this_month: currentUsed + 1 })
      .eq('id', dbUserId);
  }

  // 4. Update the proposal count on the post
  await supabase
    .from('hiring_posts')
    .update({ proposal_count: post.proposal_count + 1 })
    .eq('id', params.post_id);
  
  // 5. Create notification for the client
  try {
     const { data: clientPost } = await supabase.from('hiring_posts').select('client_id, title').eq('id', params.post_id).single();
     if (clientPost) {
         await (supabase as any).from('notifications').insert({
             user_id: clientPost.client_id,
             sender_id: dbUserId,
             type: 'proposal_received',
             message: `A developer has submitted a proposal for your post: ${clientPost.title}`,
             reference_id: params.post_id,
             reference_type: 'hiring_post',
             action_data: {
                 post_title: clientPost.title,
                 link: `/client-portal`
             }
         });
     }
  } catch (err) {
      console.error("Failed to create notification", err);
  }

  revalidatePath(`/client-reach/${params.post_id}`);
  revalidatePath("/client-reach");
  revalidatePath("/client-portal");

  return { success: true };
}

/**
 * Fetches all proposals for a specific hiring post.
 * Uses Admin Client to bypass RLS and ensure developer profiles are included.
 */
export async function getProposals(postId: string) {
  const { userId } = await auth();
  if (!userId) return { error: "Unauthorized" };

  const supabase = await createAdminClient();

  // Verify the requester owns the post
  const { data: post, error: postErr } = await supabase
    .from('hiring_posts')
    .select('client_id')
    .eq('id', postId)
    .single();

  if (postErr || !post) return { error: "Post not found" };
  
  // Get the db user id of the requester to check ownership
  const dbUserId = await getServerUserId();
  const profile = await (await createAdminClient()).from('users').select('clerk_id').eq('id', dbUserId || '').single();
  const clerkId = profile.data?.clerk_id;

  if (post.client_id !== dbUserId && post.client_id !== clerkId && post.client_id !== userId) {
      // Allow if admin
      const role = await getServerUserRole();
      if (role !== 'admin') {
          return { error: "Access denied. You don't own this post." };
      }
  }

  const { data, error } = await supabase
    .from("developer_proposals")
    .select(`
      *,
      developer:users!developer_proposals_developer_id_fkey (
        id,
        full_name,
        avatar_url,
        is_verified
      )
    `)
    .eq("post_id", postId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching proposals:", error);
    return { error: error.message };
  }

  return { proposals: data || [] };
}

/**
 * Accepts a developer's proposal.
 * Updates both the proposal and the hiring post status.
 */
export async function acceptProposal(proposalId: string, postId: string, developerId: string) {
  const { userId } = await auth();
  if (!userId) return { error: "Unauthorized" };

  const dbUserId = await getServerUserId();
  const supabase = await createAdminClient();

  // 1. Verify ownership of the post
  const { data: post, error: postErr } = await supabase
    .from('hiring_posts')
    .select('id, client_id, status, title')
    .eq('id', postId)
    .single();

  if (postErr || !post) return { error: "Hiring post not found." };

  // Resolve owner correctly (handles both Clerk ID and UUID stored in post)
  const { data: ownerRow } = await supabase
    .from('users')
    .select('id')
    .eq('clerk_id', userId)
    .single();

  if (post.client_id !== ownerRow?.id && post.client_id !== userId) {
      return { error: "Unauthorized: You do not own this post." };
  }

  // Check removed: allow approving proposals even if post is closed/expired.

  // 2. Resolve the Developer's full record — need both id (UUID) and clerk_id (TEXT).
  //    approved_developer_id column in hiring_posts is TEXT with FK → users.clerk_id,
  //    so we must store clerk_id there, not the internal UUID.
  const { data: devRow } = await supabase
    .from('users')
    .select('id, clerk_id')
    .or(`clerk_id.eq.${developerId},id.eq.${developerId}`)
    .maybeSingle();

  if (!devRow) return { error: "Developer profile not found in database." };

  // 3. Update proposal status to 'approved'
  const { error: propUpdateErr } = await supabase
    .from('developer_proposals')
    .update({ status: 'approved' })
    .eq('id', proposalId);

  if (propUpdateErr) return { error: `Failed to approve proposal: ${propUpdateErr.message}` };

  // 4. Update post status to 'approved' only if it is currently 'open'.
  if (post.status === 'open') {
    const { error: postUpdateErr } = await supabase
      .from('hiring_posts')
      .update({ status: 'approved' })
      .eq('id', postId);

    if (postUpdateErr) {
      // Rollback proposal status if post update fails
      await supabase.from('developer_proposals').update({ status: 'submitted' }).eq('id', proposalId);
      return { error: `Failed to close hiring post: ${postUpdateErr.message}` };
    }
  }

  // 5. Create notification for the developer
  try {
    await supabase.from('notifications').insert({
      user_id: devRow.id,
      sender_id: ownerRow?.id || userId,
      type: 'proposal_accepted',
      message: `Congratulations! Your proposal for '${post.title}' has been accepted.`,
      reference_id: postId,
      reference_type: 'hiring_post',
      action_data: { link: `/workspace` }
    });
  } catch (err) {
    console.error("Failed to create acceptance notification", err);
  }

  revalidatePath(`/client-reach/${postId}`);
  revalidatePath("/client-portal");
  revalidatePath("/client-reach");

  return { success: true };
}

/**
 * Adds a developer directly to a workspace.
 */
export async function addDeveloperToWorkspace(developerId: string, workspaceId: string) {
  const { userId } = await auth();
  if (!userId) return { error: "Unauthorized" };

  const dbUserId = await getServerUserId();
  const supabase = await createAdminClient();

  // 1. Verify owner is in workspace as owner/admin
  const { data: membership } = await supabase
    .from('workspace_members')
    .select('role')
    .eq('workspace_id', workspaceId)
    .eq('user_id', dbUserId)
    .single();

  if (!membership || !['owner', 'admin'].includes(membership.role)) {
    return { error: "You don't have permission to add members to this workspace." };
  }

  // 2. Resolve Developer ID
  const { data: devRow } = await supabase
    .from('users')
    .select('id, full_name')
    .or(`clerk_id.eq.${developerId},id.eq.${developerId}`)
    .maybeSingle();

  if (!devRow) return { error: "Developer profile not found." };

  // 3. Check if already member
  const { data: existingMember } = await supabase
    .from('workspace_members')
    .select('id, status')
    .eq('workspace_id', workspaceId)
    .eq('user_id', devRow.id)
    .maybeSingle();

  if (existingMember && existingMember.status === 'active') {
    return { error: "Developer is already an active member of this workspace." };
  }

  let memberError = null;
  if (existingMember) {
      const { error } = await supabase.from('workspace_members').update({ status: 'active', role: 'member' }).eq('id', existingMember.id);
      memberError = error;
  } else {
      const { error } = await supabase.from('workspace_members').insert({
        workspace_id: workspaceId,
        user_id: devRow.id,
        role: 'member',
        status: 'active'
      });
      memberError = error;
  }

  if (memberError) {
      return { error: `Failed to add member: ${memberError.message}` };
  }

  // 4. System message
  await supabase.from('messages').insert({
    workspace_id: workspaceId,
    sender_id: dbUserId,
    content: `${devRow.full_name || 'A developer'} joined the team.`,
    is_system_message: true,
  });

  return { success: true };
}

