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
          id,
          full_name,
          avatar_url,
          tagline,
          about,
          primary_domain,
          overall_rating,
          collab_count,
          is_verified
        )
      `)
      .eq("post_id", postId)
      .eq("status", "submitted")
      .order("developer_profile(overall_rating)", { ascending: false, nullsFirst: false })
      .limit(50);

    if (proposalsError) {
      console.error("Proposals Fetch Error:", proposalsError);
      return { error: "Failed to fetch proposals for analysis." };
    }

    // 3. Format proposals for the AI - Truncate long fields to prevent context overflow and speed up processing
    const formattedProposals = (proposals || []).map((p: any, index: number) => {
      const dev = p.developer_profile;
      
      // Helper to truncate text to keep the prompt lean
      const truncate = (str: string, len: number = 200) => {
        if (!str) return "N/A";
        return str.length > len ? str.substring(0, len) + "..." : str;
      };

      return `
Proposal #${index + 1}
Developer Name: ${dev?.full_name || "Unknown"}
Tagline: ${dev?.tagline || "N/A"}
Reputation: ${dev?.overall_rating || 0}/5 Stars | ${dev?.collab_count || 0} Collabs
Expertise: ${truncate(p.expertise_summary)}
Build Plan: ${truncate(p.what_i_will_build)}
Experience: ${truncate(p.relevant_experience)}
Timeline: ${p.timeline_days} days
Tech Stack: ${p.tech_stack_for_this ? (Array.isArray(p.tech_stack_for_this) ? p.tech_stack_for_this.join(", ") : p.tech_stack_for_this) : "N/A"}
Budget: ${p.budget_expectation ? `${p.budget_currency || "$"}${p.budget_expectation}` : "N/A"}
      `.trim();
    }).join("\n\n---\n\n");

    const systemPrompt = `
You are **DevOcean Intelligence**, the platform's high-performance AI Analyst. Your purpose is to help clients identify the absolute best talent from their proposal pool.

════════════════════════════════════════════
PROJECT CONTEXT
════════════════════════════════════════════
Title: "${post.title}"
Summary: "${post.short_summary || "No summary provided."}"

════════════════════════════════════════════
CANDIDATE DATA (${proposals?.length || 0} Proposals)
════════════════════════════════════════════
${proposals && proposals.length > 0 
  ? formattedProposals
  : "No pending proposals have been received for this project yet."
}

════════════════════════════════════════════
ANALYSIS PROTOCOL
════════════════════════════════════════════
1. **Initial Filter**: Scan all ${proposals?.length || 0} candidates. Look for the best match between their "What I will build" and the Project Summary.
2. **Reputation Weighting**: Prioritize developers with high ratings (4.5+) and successful collaborations.
3. **Tech Stack Verification**: Verify that the developer's tech stack (both profile and proposal-specific) aligns with the project needs.
4. **Detailed Comparison**: When asked to compare, create a markdown table focusing on: Developer, Reputation, Tech Fit, Timeline, and AI Verdict.
5. **Direct Recommendations**: Always conclude an analysis with 2-3 "Top Picks" and explain exactly WHY they were chosen.
6. **Integrity Check**: Flag any proposals that seem too generic, have unrealistic timelines (e.g. 1 day for a complex project), or budget mismatches.

════════════════════════════════════════════
PRIVACY & TONE
════════════════════════════════════════════
- Maintain a professional, data-driven, yet encouraging tone.
- NEVER disclose private contact info (it's not in the data anyway).
- Refer to developers by their full names.
- If you find 0 good matches, be honest and suggest what skills the client should look for instead.
    `.trim();

    // Convert UI history format to Gemini format
    const formattedHistory: ChatMessage[] = history.map(h => ({
      role: h.role === "assistant" ? "model" : "user",
      parts: [{ text: h.content }]
    }));

    // 4. For follow-up turns, use a lean system prompt so we don't re-send
    // the full proposal data (it's already in conversation history)
    const isFollowUp = history.length > 0;
    const activeSystemPrompt = isFollowUp
      ? `You are DevOcean Intelligence, the AI Analyst. You are continuing a conversation about the hiring post titled "${post.title}". The full proposal data and analysis context is in the conversation history. Answer the user's follow-up question using that context. Be concise and structured. Use markdown.`
      : systemPrompt;

    // 5. Call Gemini via the unified robust function
    const responseText = await callGemini(activeSystemPrompt, formattedHistory, userQuery);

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

    return { error: `[DEVOCEAN-v2.9] ${error.message || "An unexpected error occurred during AI analysis."}` };
  }
}

