"use server";

import { auth } from "@clerk/nextjs/server";
import { createAdminClient } from "@/lib/supabase/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

export async function analyzeProposalsWithAI(postId: string, userQuery: string) {
  const { userId } = await auth();
  if (!userId) {
    return { error: "Unauthorized" };
  }

  try {
    const supabase = await createAdminClient();

    // 1. Verify that the user owns the post
    const { data: post, error: postError } = await (supabase as any)
      .from("hiring_posts")
      .select("id, client_id, title, short_summary")
      .eq("id", postId)
      .single();

    if (postError || !post) {
      return { error: "Failed to verify post ownership or post not found." };
    }

    // Resolve internal user UUID for robust comparison
    const { data: userData } = await supabase
      .from('users')
      .select('id')
      .eq('clerk_id', userId)
      .single();

    const isOwner = (post.client_id === userId) || (post.client_id === userData?.id);

    if (!isOwner) {
      return { error: "You are not authorized to analyze proposals for this post." };
    }

    // 2. Fetch the "Best" 10 proposals based on developer reputation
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
        developer_profile:users (
          full_name,
          overall_rating,
          collab_count
        )
      `)
      .eq("post_id", postId)
      .eq("status", "pending")
      .order("developer_profile(overall_rating)", { ascending: false, nullsFirst: false })
      .limit(10);

    if (proposalsError) {
      return { error: "Failed to fetch proposals for analysis." };
    }

    // 3. Format proposals for the AI
    const formattedProposals = (proposals || []).map((p: any, index: number) => {
      const dev = p.developer_profile;
      return `
Proposal #${index + 1}
Developer Name: ${dev?.full_name || "Unknown"}
Reputation: ${dev?.overall_rating || 0}/5 Stars | ${dev?.collab_count || 0} Successful Collaborations
Expertise: ${p.expertise_summary}
What they will build: ${p.what_i_will_build}
Experience: ${p.relevant_experience || "N/A"}
Timeline: ${p.timeline_days} days
Tech Stack: ${p.tech_stack_for_this ? p.tech_stack_for_this.join(", ") : "N/A"}
Budget Expectation: ${p.budget_expectation ? `${p.budget_currency || "$"}${p.budget_expectation}` : "N/A"}
      `.trim();
    }).join("\n\n-----------------\n\n");

    const prompt = `
You are Nebula Analyst, an expert technical recruiter and specialized AI assistant for the NEBULA platform.
Your goal is to help the client (the user) navigate their hiring process and analyze candidate proposals for their project.

CONTEXT:
Project Title: "${post.title}"
Project Summary: "${post.short_summary || "No summary provided."}"

PROPOSALS DATA:
${proposals && proposals.length > 0 
  ? `There are ${proposals.length} pending proposals:\n${formattedProposals}`
  : "No pending proposals have been received for this project yet."
}

USER QUERY:
"${userQuery}"

INSTRUCTIONS:
1. If the query is a greeting (e.g., "Hi", "Hello"), respond warmly as Nebula Analyst, introduce yourself, and briefly mention the status of their project (e.g., how many proposals they have).
2. If the query is about analyzing proposals, use the provided data to give specific, objective recommendations. Reference developers by name or Proposal number.
3. If the user asks general questions, "yes/no" questions, or for suggestions, answer them helpfully in the context of NEBULA and this project.
4. If there are no proposals and the user asks about them, explain that none have arrived yet and perhaps offer advice on the project description to attract developers.
5. Be concise, professional, and friendly. Use clean markdown for formatting.
    `.trim();

    // 4. Send to Gemini
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();

    return { response: responseText };

  } catch (error: any) {
    console.error("AI Analysis Error:", error);
    if (error.message?.includes("429") || error.message?.includes("quota") || error.message?.includes("Quota")) {
      return { error: "The AI Analyst is temporarily busy (Quota Exceeded). Please try again in 60 seconds." };
    }
    return { error: error.message || "An unexpected error occurred during AI analysis." };
  }
}
