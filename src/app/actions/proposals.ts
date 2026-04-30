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
  // Using one admin client for all operations in this action for consistency.

  // 1. Enforce 100-proposal limit.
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

  if (post.proposal_count >= 100) {
    return { error: "This post has reached its maximum limit of 100 proposals." };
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
    if (error.code === '23505') { // unique violation
       return { error: "You have already submitted a proposal for this post." };
    }
    return { error: `Failed to submit proposal: ${error.message}` };
  }
  
  // Create notification for the client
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
      // We don't fail the proposal submission if notification fails
  }

  revalidatePath(`/client-reach/${params.post_id}`);
  revalidatePath("/client-reach");

  return { success: true };
}
