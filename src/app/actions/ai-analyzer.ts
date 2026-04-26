"use server";

import { auth } from "@clerk/nextjs/server";
import { createClient } from "@/lib/supabase/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

export async function analyzeProposalsWithAI(postId: string, userQuery: string) {
  const { userId } = await auth();
  if (!userId) {
    return { error: "Unauthorized" };
  }

  try {
    const supabase = await createClient();

    // 1. Verify that the user owns the post
    const { data: post, error: postError } = await (supabase as any)
      .from("hiring_posts")
      .select("id, client_id, title, short_summary")
      .eq("id", postId)
      .single();

    if (postError || !post) {
      return { error: "Failed to verify post ownership or post not found." };
    }

    if (post.client_id !== userId) {
      return { error: "You are not authorized to analyze proposals for this post." };
    }

    // 2. Fetch the proposals
    const { data: proposals, error: proposalsError } = await (supabase as any)
      .from("developer_proposals")
      .select(`
        id,
        expertise_summary,
        what_i_will_build,
        relevant_experience,
        timeline_days,
        tech_stack_for_this,
        budget_expectation,
        budget_currency,
        status,
        developer_profile:developer_profiles (
          display_name
        )
      `)
      .eq("post_id", postId)
      .eq("status", "pending")
      .order("created_at", { ascending: false });

    if (proposalsError) {
      return { error: "Failed to fetch proposals for analysis." };
    }

    if (!proposals || proposals.length === 0) {
      return { response: "No pending proposals found for this post." };
    }

    // 3. Format proposals for the AI
    const formattedProposals = proposals.map((p: any, index: number) => {
      return `
Proposal #${index + 1}
Developer Name: ${p.developer_profile?.display_name || "Unknown"}
Expertise: ${p.expertise_summary}
What they will build: ${p.what_i_will_build}
Experience: ${p.relevant_experience || "N/A"}
Timeline: ${p.timeline_days} days
Tech Stack: ${p.tech_stack_for_this ? p.tech_stack_for_this.join(", ") : "N/A"}
Budget Expectation: ${p.budget_expectation ? `${p.budget_currency || "$"}${p.budget_expectation}` : "N/A"}
      `.trim();
    }).join("\n\n-----------------\n\n");

    const prompt = `
You are an expert technical recruiter and AI assistant for the NEBULA platform.
A client has posted a hiring post titled: "${post.title}" (${post.short_summary}).

They have received ${proposals.length} pending proposals.
The client has a specific query about these proposals:
"${userQuery}"

Here are the proposals:
${formattedProposals}

Please analyze the proposals and answer the client's query. Provide specific recommendations, highlighting which developers are the best fit for their query. Be concise, objective, and reference the developers by name or Proposal number. Format your response in clean markdown.
    `.trim();

    // 4. Send to Gemini
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();

    return { response: responseText };

  } catch (error: any) {
    console.error("AI Analysis Error:", error);
    return { error: error.message || "An unexpected error occurred during AI analysis." };
  }
}
