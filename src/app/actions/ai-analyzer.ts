"use server";

import { auth } from "@clerk/nextjs/server";
import { createAdminClient } from "@/lib/supabase/server";
import { callGemini, ChatMessage } from "@/lib/ai/proposalAnalyzer";

/**
 * Server action to analyze proposals for a specific hiring post.
 * Now supports conversation history for context-aware follow-ups.
 */
export async function analyzeProposalsWithAI(
  postId: string, 
  userQuery: string,
  history: { role: "user" | "assistant"; content: string }[] = []
) {
  const { userId } = await auth();
  if (!userId) {
    return { error: "Unauthorized" };
  }

  try {
    const supabase = await createAdminClient();

    // 1. Verify that the user owns the post or has access
    const { data: post, error: postError } = await (supabase as any)
      .from("hiring_posts")
      .select("id, client_id, title, short_summary")
      .eq("id", postId)
      .single();

    if (postError || !post) {
      return { error: "Failed to verify project access. Please ensure you are logged in correctly." };
    }

    // Resolve internal user UUID for robust comparison
    const { data: userData } = await supabase
      .from('users')
      .select('id')
      .eq('clerk_id', userId)
      .single();

    const isOwner = (post.client_id === userData?.id);

    if (!isOwner) {
      return { error: "You are not authorized to analyze proposals for this project." };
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
      .eq("status", "submitted")
      .order("developer_profile(overall_rating)", { ascending: false, nullsFirst: false })
      .limit(10);

    if (proposalsError) {
      console.error("Proposals Fetch Error:", proposalsError);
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
Tech Stack: ${p.tech_stack_for_this ? (Array.isArray(p.tech_stack_for_this) ? p.tech_stack_for_this.join(", ") : p.tech_stack_for_this) : "N/A"}
Budget Expectation: ${p.budget_expectation ? `${p.budget_currency || "$"}${p.budget_expectation}` : "N/A"}
      `.trim();
    }).join("\n\n-----------------\n\n");

    const systemPrompt = `
You are DevOcean Analyst, an expert technical recruiter and specialized AI assistant for the DEVOCEAN platform.
Your goal is to help the client (the user) navigate their hiring process and analyze candidate proposals for their project.

CONTEXT:
Project Title: "${post.title}"
Project Summary: "${post.short_summary || "No summary provided."}"

PROPOSALS DATA:
${proposals && proposals.length > 0 
  ? `There are ${proposals.length} pending proposals:\n${formattedProposals}`
  : "No pending proposals have been received for this project yet."
}

INSTRUCTIONS:
1. If the query is a greeting, respond warmly as DevOcean Analyst and mention the project status.
2. If analyzing proposals, be objective and reference specific developers by name or Proposal number.
3. Help compare developers based on their reputation, expertise, and how well their "what I will build" matches the project summary.
4. Be concise, professional, and friendly. Use clean markdown.
5. If the user asks general questions, stay in character as an expert recruiter for this specific project.
    `.trim();

    // Convert UI history format to Gemini format
    const formattedHistory: ChatMessage[] = history.map(h => ({
      role: h.role === "assistant" ? "model" : "user",
      parts: [{ text: h.content }]
    }));

    // 4. Call Gemini via the unified robust function
    const responseText = await callGemini(systemPrompt, formattedHistory, userQuery);

    return { response: responseText };

  } catch (error: any) {
    console.error("AI Analysis Action Error:", error);
    
    // Handle specific error types
    if (error.message?.includes("API key")) {
      return { error: "The AI service is not configured correctly (API Key Missing). Please contact support." };
    }
    
    if (error.message?.includes("503") || error.message?.includes("busy")) {
      return { error: "The AI Analyst is temporarily overloaded. Please wait a few seconds and try again." };
    }

    if (error.message?.includes("429") || error.message?.includes("quota")) {
      return { error: "The AI Analyst has reached its temporary limit. Please try again in 60 seconds." };
    }

    return { error: `[DEVOCEAN-v2.3] ${error.message || "An unexpected error occurred during AI analysis."}` };
  }
}

