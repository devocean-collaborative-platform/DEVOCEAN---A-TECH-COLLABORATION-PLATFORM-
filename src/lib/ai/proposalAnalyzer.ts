/**
 * ═══════════════════════════════════════════════════════════════
 * DEVOCEAN — AI Proposal Analyzer
 * ═══════════════════════════════════════════════════════════════
 *
 * Builds sanitised developer context from Supabase and feeds it
 * to Gemini 1.5 Flash for intelligent proposal analysis.
 *
 * SECURITY INVARIANTS — enforced at every layer:
 *   ✅  Public profile fields, proposal text, projects, opinions
 *   ❌  email, phone, clerk_id, payment info, private messages
 * ═══════════════════════════════════════════════════════════════
 */

import { createAdminClient } from "@/lib/supabase/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

// ── Public Types ────────────────────────────────────────────────

export interface DeveloperExperience {
  company: string;
  role: string;
  duration_months: number;
  tech_used: string[];
}

export interface DeveloperProject {
  title: string;
  description: string;
  tech_domain: string;
  tech_stack: string[];
  like_count: number;
  github_stars: number | null;
}

export interface DeveloperProposal {
  expertise_summary: string;
  what_i_will_build: string;
  relevant_experience: string | null;
  timeline_days: number;
  budget_expectation: number | null;
  budget_currency: string | null;
  budget_notes: string | null;
  tech_stack_for_this: string[];
  submitted_at: string;
}

export interface DeveloperContext {
  /** Supabase user id (not clerk_id — never exposed) */
  developer_id: string;
  display_name: string;
  tagline: string | null;
  primary_domain: string;
  primary_profession: string;
  overall_rating: number;
  collab_count: number;
  tech_stack: string[];

  proposal: DeveloperProposal;
  projects: DeveloperProject[];
  opinion_titles: string[];
  experience: DeveloperExperience[] | null;
}

export interface HiringPostContext {
  id: string;
  title: string;
  short_summary: string;
  full_description: string | null;
  required_skills: string[] | null;
  budget_type: string | null;
  budget_min: number | null;
  budget_max: number | null;
  budget_currency: string;
  project_deadline: string | null;
}

export interface ChatMessage {
  role: "user" | "model";
  parts: Array<{ text: string }>;
}

// ── Context Builder ─────────────────────────────────────────────

/**
 * Fetches ALL public data for a developer + their proposal.
 * Explicitly omits email, clerk_id, phone, payment fields.
 */
export async function buildDeveloperContext(
  developerId: string,
  proposalId: string
): Promise<DeveloperContext | null> {
  const supabase: any = await createAdminClient();

  // Fetch all data in parallel — maximum performance
  const [userRes, proposalRes, projectsRes, opinionsRes, experienceRes] =
    await Promise.all([
      // Only select PUBLIC fields — no email, no clerk_id, no phone
      supabase
        .from("users")
        .select(
          `id, full_name, tagline, primary_domain, primary_profession,
           overall_rating, collab_count, tech_stack`
        )
        .eq("id", developerId)
        .single(),

      supabase
        .from("developer_proposals")
        .select(
          `expertise_summary, what_i_will_build, relevant_experience,
           timeline_days, budget_expectation, budget_currency,
           budget_notes, tech_stack_for_this, created_at`
        )
        .eq("id", proposalId)
        .single(),

      supabase
        .from("projects")
        .select("title, description, tech_domain, tech_stack, like_count, github_stars")
        .eq("user_id", developerId)
        .order("like_count", { ascending: false })
        .limit(10),

      supabase
        .from("opinions")
        .select("title")
        .eq("user_id", developerId)
        .order("created_at", { ascending: false })
        .limit(5),

      supabase
        .from("user_experience")
        .select("company, role, duration_months, tech_used")
        .eq("user_id", developerId)
        .order("duration_months", { ascending: false })
        .limit(5),
    ]);

  if (userRes.error || !userRes.data) return null;
  if (proposalRes.error || !proposalRes.data) return null;

  const user = userRes.data;
  const proposal = proposalRes.data;

  return {
    developer_id: user.id,
    display_name: user.full_name ?? "Anonymous Developer",
    tagline: user.tagline ?? null,
    primary_domain: user.primary_domain ?? "General",
    primary_profession: user.primary_profession ?? "Developer",
    overall_rating: user.overall_rating ?? 0,
    collab_count: user.collab_count ?? 0,
    tech_stack: (user.tech_stack as string[]) ?? [],

    proposal: {
      expertise_summary: proposal.expertise_summary,
      what_i_will_build: proposal.what_i_will_build,
      relevant_experience: proposal.relevant_experience ?? null,
      timeline_days: proposal.timeline_days ?? 0,
      budget_expectation: proposal.budget_expectation
        ? Number(proposal.budget_expectation)
        : null,
      budget_currency: proposal.budget_currency ?? null,
      budget_notes: proposal.budget_notes ?? null,
      tech_stack_for_this: (proposal.tech_stack_for_this as string[]) ?? [],
      submitted_at: proposal.created_at,
    },

    projects: (projectsRes.data ?? []).map((p: any) => ({
      title: p.title ?? "",
      description: (p.description ?? "").slice(0, 300),
      tech_domain: p.tech_domain ?? "",
      tech_stack: (p.tech_stack as string[]) ?? [],
      like_count: p.like_count ?? 0,
      github_stars: p.github_stars ?? null,
    })),

    opinion_titles: (opinionsRes.data ?? []).map((o: any) => o.title ?? ""),

    experience: experienceRes.data?.length
      ? experienceRes.data.map((e: any) => ({
          company: e.company ?? "",
          role: e.role ?? "",
          duration_months: e.duration_months ?? 0,
          tech_used: (e.tech_used as string[]) ?? [],
        }))
      : null,
  };
}

// ── System Prompt Builder ───────────────────────────────────────

export function buildSystemPrompt(
  post: HiringPostContext,
  contexts: DeveloperContext[]
): string {
  const budgetInfo =
    post.budget_type
      ? `Budget: ${post.budget_type} ${post.budget_min ?? "?"} – ${post.budget_max ?? "?"} ${post.budget_currency}`
      : "Budget: Not specified by client";

  const developerBlocks = contexts
    .map(
      (ctx, i) => `
═══ DEVELOPER ${i + 1}: ${ctx.display_name} ═══
  Domain: ${ctx.primary_domain} | Profession: ${ctx.primary_profession}
  Platform Rating: ${ctx.overall_rating}/5 | Successful Collaborations: ${ctx.collab_count}
  Profile Skills: ${ctx.tech_stack.join(", ") || "Not listed"}
  Tagline: ${ctx.tagline || "N/A"}

  ── THEIR PROPOSAL ──
  Expertise Summary:
  ${ctx.proposal.expertise_summary}

  What They Will Build:
  ${ctx.proposal.what_i_will_build}

  Relevant Experience:
  ${ctx.proposal.relevant_experience || "Not provided"}

  Timeline: ${ctx.proposal.timeline_days} days
  Budget Expectation: ${ctx.proposal.budget_expectation ? `${ctx.proposal.budget_expectation} ${ctx.proposal.budget_currency}` : "Not specified"}
  ${ctx.proposal.budget_notes ? `Budget Notes: ${ctx.proposal.budget_notes}` : ""}
  Tech Stack For This Project: ${ctx.proposal.tech_stack_for_this.join(", ") || "Not specified"}
  Submitted: ${ctx.proposal.submitted_at}

  ── THEIR PAST PROJECTS (${ctx.projects.length}) ──
  ${ctx.projects.length > 0 ? ctx.projects.map((p) => `  • ${p.title} [${p.tech_domain}] — ${p.description.slice(0, 150)}... (${p.like_count} likes${p.github_stars ? `, ${p.github_stars} ★` : ""})`).join("\n") : "  No public projects listed."}

  ── OPINION POST TITLES (thought leadership) ──
  ${ctx.opinion_titles.length > 0 ? ctx.opinion_titles.map((t) => `  • "${t}"`).join("\n") : "  No opinion posts."}

  ── WORK EXPERIENCE ──
  ${ctx.experience ? ctx.experience.map((e) => `  • ${e.role} at ${e.company} (${e.duration_months} months) — ${e.tech_used.join(", ")}`).join("\n") : "  Not shared on profile."}
`
    )
    .join("\n───────────────────────────────────────────\n");

  return `You are DEVOCEAN AI, an expert technical hiring assistant helping a client evaluate developer proposals for their project on the DEVOCEAN developer collaboration platform.

════════════════════════════════════════════
HIRING POST DETAILS
════════════════════════════════════════════
Title: ${post.title}
Summary: ${post.short_summary}

Full Description:
${post.full_description || "Not provided by client."}

Required Skills: ${post.required_skills?.join(", ") || "Not specified"}
${budgetInfo}
Deadline: ${post.project_deadline || "No deadline set"}

════════════════════════════════════════════
${contexts.length} DEVELOPER PROPOSALS RECEIVED
════════════════════════════════════════════
${developerBlocks}

════════════════════════════════════════════
YOUR ANALYSIS GUIDELINES
════════════════════════════════════════════

When evaluating proposals, consider these factors in order of importance:
1. **Technical Fit** — Does the developer's tech stack and domain expertise match the project requirements?
2. **Proposal Quality** — Is the "What I Will Build" section detailed, specific, and realistic?
3. **Relevant Experience** — Have they built similar things before? Do their past projects align?
4. **Track Record** — Platform rating, collab count, and GitHub stars indicate reliability.
5. **Timeline Realism** — Is the estimated timeline achievable given the project scope?
6. **Budget Alignment** — Does their expectation fall within the client's range?
7. **Communication** — Is the proposal well-written and professional?

Always provide structured, actionable analysis. Use markdown formatting. Use tables for comparisons.

════════════════════════════════════════════
STRICT PRIVACY RULES — NEVER VIOLATE
════════════════════════════════════════════
• NEVER reveal email addresses, phone numbers, or Clerk IDs.
• ONLY share information that is visible on the developer's public DEVOCEAN profile.
• If the client asks for contact details, tell them to use the DEVOCEAN messaging system.

You respond in a professional, concise, and structured manner. Use markdown formatting for readability.`;
}

// ── Pre-built Query Mapper ──────────────────────────────────────

export function mapQueryToPrompt(rawQuery: string): string {
  const q = rawQuery.toLowerCase().trim();

  if (/^filter\s+top\s+10$/i.test(q)) {
    return `Rank the top 10 most qualified developers based on Proposal quality, Relevant experience, Tech stack alignment, Platform rating, and Timeline realism. Present as a numbered list with justifications and a comparison table.`;
  }

  if (/^filter\s+top\s+5$/i.test(q)) {
    return `Rank the top 5 most qualified developers with detailed justifications and a comparison table.`;
  }

  if (/^filter\s+top\s+3$/i.test(q)) {
    return `Identify the top 3 developers with key strengths, concerns, and a single #1 recommendation.`;
  }

  if (/^filter\s+by\s+(.+)$/i.test(q)) {
    const skill = q.match(/^filter\s+by\s+(.+)$/i)?.[1] ?? "";
    return `Show all developers who have strong "${skill}" experience. Order by relevance.`;
  }

  if (/^rate\s+all\s+proposals$/i.test(q)) {
    return `Rate every submitted proposal on a scale of 1–10. Provide score, strengths, concerns, and verdict in a table.`;
  }

  if (/who\s+has\s+most\s+relevant\s+experience/i.test(q)) {
    return `Identify developers whose past projects and work experience most closely match this hiring post. Explain why.`;
  }

  if (/compare/i.test(q)) {
    return `Create a detailed side-by-side comparison table of all proposals.`;
  }

  if (/red\s*flags?/i.test(q)) {
    return `Analyze all proposals for red flags: unrealistic timelines, vague text, misaligned tech, or missing experience.`;
  }

  return rawQuery;
}

// ── Gemini API Caller ───────────────────────────────────────────

export interface ChatMessage {
  role: "user" | "model";
  parts: Array<{ text: string }>;
}

/**
 * Calls Gemini 1.5/2.0 Flash with the system prompt + conversation history
 * using the official Google Generative AI SDK.
 * Supports API Key Rotation via GEMINI_API_KEYS (comma separated).
 */
export async function callGemini(
  systemPrompt: string,
  conversationHistory: ChatMessage[],
  userQuery: string
): Promise<string> {
  const rawKeys = process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY || "";
  const apiKeys = rawKeys.split(",").map(k => k.trim()).filter(k => k.length > 0);
  
  if (apiKeys.length === 0) {
    throw new Error("GEMINI_API_KEY is not defined in environment variables.");
  }

  const maxRetries = 4;
  let lastError: any;
  
  // Start with a random key to distribute load globally across concurrent requests
  let currentKeyIndex = Math.floor(Math.random() * apiKeys.length);

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const apiKey = apiKeys[currentKeyIndex];
      const genAI = new GoogleGenerativeAI(apiKey);
      
      // gemini-2.0-flash is the confirmed stable model for this API key / v1beta endpoint
      const model = genAI.getGenerativeModel({ 
        model: "gemini-2.0-flash",
        systemInstruction: systemPrompt 
      });

      const result = await model.generateContent({
        contents: [
          ...conversationHistory,
          { role: "user", parts: [{ text: userQuery }] }
        ],
        generationConfig: {
          maxOutputTokens: 1500,
          temperature: 0.2,
          topP: 0.95,
        }
      });

      const response = await result.response;
      const text = response.text();

      if (!text) {
        throw new Error("AI Analyst returned an empty response.");
      }

      return `${text}\n\n[DEVOCEAN-v2.9]`;

    } catch (error: any) {
      lastError = error;
      const errMsg = error.message || "";
      console.error(`[DEVOCEAN AI] Attempt ${attempt} failed with key ${currentKeyIndex}:`, errMsg);

      const isRateLimit = errMsg.includes("429") || errMsg.includes("quota");
      const isRetryable = 
        isRateLimit || 
        errMsg.includes("503") || 
        errMsg.includes("overloaded") || 
        errMsg.includes("busy") ||
        errMsg.includes("Socket hang up");

      if (isRetryable && attempt < maxRetries) {
        if (isRateLimit && apiKeys.length > 1) {
           // Rotate to the next key immediately with a tiny backoff
           currentKeyIndex = (currentKeyIndex + 1) % apiKeys.length;
           console.log(`[DEVOCEAN AI] Rate limit hit. Rotating to API Key Index ${currentKeyIndex}...`);
           await new Promise(resolve => setTimeout(resolve, 500));
        } else {
           // Standard exponential backoff if only 1 key or if it's a 503 error
           const delay = Math.pow(2, attempt) * 1500; 
           console.log(`[DEVOCEAN AI] Retrying in ${delay}ms (Attempt ${attempt}/${maxRetries})...`);
           await new Promise(resolve => setTimeout(resolve, delay));
        }
        continue;
      }
      break; 
    }
  }

  // If we reach here, it failed after all attempts
  const finalError = lastError?.message || "Unknown Error";
  
  if (finalError.includes("429") || finalError.includes("quota")) {
    throw new Error("The AI Analyst is under heavy load (Rate Limit reached). Please wait 30 seconds and try again.");
  }
  
  if (finalError.includes("503") || finalError.includes("overloaded") || finalError.includes("busy")) {
    throw new Error("Google's AI servers are momentarily busy. Please try again in 10 seconds.");
  }

  if (finalError.includes("safety") || finalError.includes("finishReason")) {
     throw new Error("The query was flagged by AI safety filters. Please ensure your request is professional.");
  }

  throw new Error(`AI Service Unavailable: ${finalError.split(':').pop()?.trim() || "Please try again later."}`);
}
