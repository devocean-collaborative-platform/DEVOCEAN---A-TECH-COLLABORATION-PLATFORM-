"use server";

import { auth } from "@clerk/nextjs/server";
import { createClient } from "@/lib/supabase/server";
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

  const supabase = await createClient();

  // Resolve Clerk ID to Supabase UUID
  const { data: userData, error: userError } = await supabase
    .from("users")
    .select("id")
    .eq("clerk_id", userId)
    .single();

  if (userError || !userData) {
    return { error: "User record not found. Please complete onboarding." };
  }

  const dbUserId = userData.id;

  // Insert the post
  const { data, error } = await (supabase as any)
    .from("hiring_posts")
    .insert({
      client_id: userId, // Use Clerk ID for consistency with schema
      title: params.title,
      short_summary: params.short_summary,
      full_description: params.full_description || null,
      required_skills: params.required_skills || [],
      project_deadline: params.project_deadline || null,
      budget_type: params.budget_type || null,
      budget_min: params.budget_min || null,
      budget_max: params.budget_max || null,
      status: "open",
    })
    .select("id")
    .single();

  if (error) {
    console.error("Error creating hiring post:", error);
    return { error: "Failed to create hiring post." };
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

  const supabase = await createClient();

  // Resolve Clerk ID to Supabase UUID
  const { data: userData, error: userError } = await supabase
    .from("users")
    .select("id")
    .eq("clerk_id", userId)
    .single();

  if (userError || !userData) return { error: "User not found" };

  // RLS will enforce that the user owns the post
  const { error } = await (supabase as any)
    .from("hiring_posts")
    .update({ status: "closed" })
    .eq("id", postId)
    .eq("client_id", userId);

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

  const supabase = await createClient();

  // Resolve Clerk ID to Supabase UUID
  const { data: userData, error: userError } = await supabase
    .from("users")
    .select("id")
    .eq("clerk_id", userId)
    .single();

  if (userError || !userData) return { error: "User not found" };
  const dbUserId = userData.id;

  // Check if already liked
  const { data: existingLike } = await supabase
    .from("hiring_post_likes")
    .select("post_id")
    .eq("post_id", postId)
    .eq("user_id", dbUserId)
    .single();

  if (existingLike) {
    // Unlike (Trigger will decrement count)
    const { error: unlikeError } = await supabase
      .from("hiring_post_likes")
      .delete()
      .eq("post_id", postId)
      .eq("user_id", userId);

    if (unlikeError) return { error: "Failed to unlike" };
  } else {
    // Like (Trigger will increment count)
    const { error: likeError } = await supabase
      .from("hiring_post_likes")
      .insert({ post_id: postId, user_id: userId });

    if (likeError) return { error: "Failed to like" };
  }

  revalidatePath("/client-reach");
  revalidatePath(`/client-reach/${postId}`);
  
  return { success: true, isLiked: !existingLike };
}
