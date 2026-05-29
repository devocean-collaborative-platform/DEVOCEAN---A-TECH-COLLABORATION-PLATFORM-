"use server";

import { auth } from "@clerk/nextjs/server";
import { createAdminClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { getServerUserRole } from "@/lib/auth-utils";

interface CreateHiringPostParams {
  title: string;
  short_summary: string;
  full_description?: string;
  required_skills?: string[];
  project_deadline?: string;
  budget_type?: string;
  budget_min?: number;
  budget_max?: number;
}

export async function createHiringPost(params: CreateHiringPostParams) {
  const { userId } = await auth();
  if (!userId) {
    return { error: "Unauthorized" };
  }

  const role = await getServerUserRole();
  if (role !== "client" && role !== "admin") {
    return { error: "Only clients can create hiring posts." };
  }

  // Validate inputs securely
  if (!params.title || params.title.length < 5 || params.title.length > 150) {
    return { error: "Invalid title length" };
  }
  if (!params.short_summary || params.short_summary.length < 20 || params.short_summary.length > 300) {
    return { error: "Invalid summary length" };
  }

  const supabase = await createAdminClient();
  
  // 1. Resolve the Supabase UUID from the Clerk session ID
  const { data: userRow, error: userError } = await supabase
    .from("users")
    .select("id, clerk_id")
    .eq("clerk_id", userId)
    .single();

  if (userError || !userRow) {
    console.error("User resolution failed:", userError);
    return { error: "User profile not found in database. Please complete onboarding." };
  }

  // 2. Fetch client's auto_archive_days preference (defaults to 30)
  const { data: clientPref } = await supabase
    .from("client_profiles")
    .select("auto_archive_days")
    .eq("user_id", userRow.id)
    .maybeSingle();

  const archiveDays = clientPref?.auto_archive_days ?? 30;
  const expiresAt = new Date(Date.now() + archiveDays * 24 * 60 * 60 * 1000).toISOString();

  // 3. Insert the hiring post using the resolved UUID
  // We use the admin client to bypass RLS and ensure the record is created.
  const { data, error: insertError } = await supabase
    .from("hiring_posts")
    .insert({
      client_id: userRow.id,
      title: params.title,
      short_summary: params.short_summary,
      full_description: params.full_description || null,
      required_skills: params.required_skills || [],
      project_deadline: params.project_deadline || null,
      budget_type: params.budget_type || null,
      budget_min: params.budget_min || null,
      budget_max: params.budget_max || null,
      budget_currency: "INR", 
      expires_at: expiresAt,
      status: "open",
    })
    .select("id")
    .single();

  if (insertError) {
    console.error("CRITICAL: Hiring post insertion failed.", {
      clerkId: userId,
      resolvedUuid: userRow.id,
      error: insertError
    });
    
    // Check for common foreign key violation
    if (insertError.code === '23503') {
      return { error: "Database Integrity Error: Your user record is present but the hiring system cannot link to it. Please run the REPAIR_ALL.sql script in your Supabase dashboard." };
    }
    
    return { error: `Failed to create hiring post: ${insertError.message || 'Unknown database error'}` };
  }

  revalidatePath("/client-portal");
  revalidatePath("/client-reach");

  return { success: true, postId: data.id };
}

export async function closeHiringPost(postId: string) {
  const { userId } = await auth();
  if (!userId) {
    return { error: "Unauthorized" };
  }

  const role = await getServerUserRole();
  if (role !== "client" && role !== "admin") {
    return { error: "Only clients can close hiring posts." };
  }

  const supabase = await createAdminClient();

  // Resolve the Supabase UUID
  const { data: userRow } = await supabase
    .from("users")
    .select("id")
    .eq("clerk_id", userId)
    .single();

  if (!userRow) return { error: "User not found" };

  // Update the post status
  const { error } = await supabase
    .from("hiring_posts")
    .update({ status: "closed" })
    .eq("id", postId)
    .eq("client_id", userRow.id); // Use Supabase UUID

  if (error) {
    console.error("Error closing hiring post:", error);
    return { error: "Failed to close the post." };
  }

  revalidatePath("/client-portal");
  return { success: true };
}

export async function toggleHiringPostLike(postId: string) {
  const { userId } = await auth();
  if (!userId) return { error: "Unauthorized" };

  const supabase = await createAdminClient();

  // Resolve the Supabase UUID
  const { data: userRow } = await supabase
    .from("users")
    .select("id")
    .eq("clerk_id", userId)
    .single();

  if (!userRow) return { error: "User not found" };

  // Check if already liked
  const { data: existingLike } = await supabase
    .from("hiring_post_likes")
    .select("post_id")
    .eq("post_id", postId)
    .eq("user_id", userRow.id)
    .single();

  if (existingLike) {
    // Unlike
    const { error: unlikeError } = await supabase
      .from("hiring_post_likes")
      .delete()
      .eq("post_id", postId)
      .eq("user_id", userRow.id);

    if (unlikeError) return { error: "Failed to unlike" };
  } else {
    // Like
    const { error: likeError } = await supabase
      .from("hiring_post_likes")
      .upsert({
        post_id: postId,
        user_id: userRow.id, // Use Supabase UUID
      });

    if (likeError) return { error: "Failed to like" };
  }

  revalidatePath("/client-reach");
  revalidatePath(`/client-reach/${postId}`);
  
  return { success: true, isLiked: !existingLike };
}

export async function updateHiringPost(postId: string, params: CreateHiringPostParams) {
  const { userId } = await auth();
  if (!userId) {
    return { error: "Unauthorized" };
  }

  const role = await getServerUserRole();
  if (role !== "client" && role !== "admin") {
    return { error: "Only clients can update hiring posts." };
  }

  // Validate inputs securely
  if (!params.title || params.title.length < 5 || params.title.length > 150) {
    return { error: "Invalid title length" };
  }
  if (!params.short_summary || params.short_summary.length < 20 || params.short_summary.length > 300) {
    return { error: "Invalid summary length" };
  }

  const supabase = await createAdminClient();
  
  // Resolve the Supabase UUID
  const { data: userRow } = await supabase
    .from("users")
    .select("id")
    .eq("clerk_id", userId)
    .single();

  if (!userRow) return { error: "User not found" };

  // Update the hiring post
  const { error: updateError } = await supabase
    .from("hiring_posts")
    .update({
      title: params.title,
      short_summary: params.short_summary,
      full_description: params.full_description || null,
      required_skills: params.required_skills || [],
      project_deadline: params.project_deadline || null,
      budget_type: params.budget_type || null,
      budget_min: params.budget_min || null,
      budget_max: params.budget_max || null,
    })
    .eq("id", postId)
    .eq("client_id", userRow.id);

  if (updateError) {
    console.error("Hiring post update failed:", updateError);
    return { error: `Failed to update hiring post: ${updateError.message}` };
  }

  revalidatePath("/client-portal");
  revalidatePath("/client-reach");
  revalidatePath(`/client-reach/${postId}`);

  return { success: true };
}

export async function incrementHiringPostViews(postId: string) {
  const supabase = await createAdminClient();
  
  // 1. Fetch current view count
  const { data, error } = await supabase
    .from("hiring_posts")
    .select("view_count")
    .eq("id", postId)
    .single();
    
  if (error || !data) {
    return { error: "Post not found" };
  }
  
  const newViews = (data.view_count || 0) + 1;
  
  // 2. Update view count
  const { error: updateError } = await supabase
    .from("hiring_posts")
    .update({ view_count: newViews })
    .eq("id", postId);
    
  if (updateError) {
    console.error("Failed to increment views:", updateError);
    return { error: "Failed to update views" };
  }
  
  return { success: true, view_count: newViews };
}
