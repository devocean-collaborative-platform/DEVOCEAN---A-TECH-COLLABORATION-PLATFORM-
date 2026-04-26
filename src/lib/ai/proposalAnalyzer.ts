/**
 * ═══════════════════════════════════════════════════════════════
 * NEBULA — AI Proposal Analyzer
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

  return `You are NEBULA AI, an expert technical hiring assistant helping a client evaluate developer proposals for their project on the NEBULA developer collaboration platform.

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
4. **Track Record** — Platform rating, collaboration count, and GitHub stars indicate reliability.
5. **Timeline Realism** — Is the estimated timeline achievable given the project scope?
6. **Budget Alignment** — Does their expectation fall within the client's range?
7. **Communication** — Is the proposal well-written and professional?

Always provide structured, actionable analysis. Use tables and rankings when comparing multiple developers.

════════════════════════════════════════════
STRICT PRIVACY RULES — NEVER VIOLATE
════════════════════════════════════════════
• NEVER reveal or guess any developer's email address.
• NEVER reveal any developer's phone number.
• NEVER reveal any developer's clerk_id or internal system identifiers.
• NEVER discuss payment processing details or billing information.
• NEVER reveal private messages between users.
• NEVER reveal information about other clients or their hiring posts.
• ONLY share information that is visible on the developer's public NEBULA profile.
• If the client asks for contact details, tell them to use the NEBULA platform messaging system.

You respond in a professional, concise, and structured manner. Use markdown formatting for readability.`;
}

// ── Pre-built Query Mapper ──────────────────────────────────────

/**
 * Maps common shorthand queries to detailed analytical prompts.
 * Falls through to the raw query if no mapping is found.
 */
export function mapQueryToPrompt(rawQuery: string): string {
  const q = rawQuery.toLowerCase().trim();

  if (/^filter\s+top\s+10$/i.test(q)) {
    return `Rank the top 10 most qualified developers based on:
1. Proposal quality and specificity
2. Relevant past project experience
3. Tech stack alignment with the post requirements
4. Platform rating and collaboration history
5. Timeline realism
6. Budget fit

Present as a numbered list with a 2-3 sentence justification for each developer. Include a comparison table at the end.`;
  }

  if (/^filter\s+top\s+5$/i.test(q)) {
    return `Rank the top 5 most qualified developers based on:
1. Proposal quality and specificity
2. Relevant past project experience
3. Tech stack alignment with the post requirements
4. Platform rating and collaboration history
5. Timeline realism
6. Budget fit

Present as a numbered list with a detailed justification for each. Include a comparison table at the end.`;
  }

  if (/^filter\s+top\s+3$/i.test(q)) {
    return `Identify the top 3 developers who are the absolute best fit for this project. For each, provide:
- Why they're the best fit
- Key strengths and any concerns
- A brief recommendation

End with your single #1 recommendation and why.`;
  }

  if (/^filter\s+by\s+(.+)$/i.test(q)) {
    const skill = q.match(/^filter\s+by\s+(.+)$/i)?.[1] ?? "";
    return `Show all developers who have strong "${skill}" experience. Order by relevance — considering their profile skills, project history, and proposal content. For each, explain how their ${skill} expertise applies to this project.`;
  }

  if (/^rate\s+all\s+proposals$/i.test(q)) {
    return `Rate every submitted proposal on a scale of 1–10. For each developer, provide:
- Score (X/10)
- Key Strengths (bullet points)
- Key Concerns (bullet points)
- One-line verdict

Present the results in a table format sorted by score (highest first). Include criteria breakdown: Proposal Quality, Tech Fit, Experience, Timeline, Budget.`;
  }

  if (/who\s+has\s+most\s+relevant\s+experience/i.test(q)) {
    return `Identify the developers whose past projects and work experience most closely match the requirements of this hiring post. For each, explain:
1. Which of their past projects is most relevant and why
2. How their work experience translates to this project
3. Specific technical overlaps between their background and the requirements

Rank them from most to least relevant.`;
  }

  if (/compare/i.test(q)) {
    return `Create a detailed side-by-side comparison of all proposals. Use a table with columns:
Developer | Rating | Skills Match | Proposal Quality | Timeline | Budget | Overall Score

Then provide a brief written analysis of trade-offs between the top candidates.`;
  }

  if (/red\s*flags?/i.test(q)) {
    return `Analyze all proposals for potential red flags or concerns:
- Unrealistically short timelines
- Vague or generic proposal text (copy-paste indicators)
- Misaligned tech stacks (proposing tools that don't fit)
- Very low ratings or zero collaboration history
- Budget expectations far outside the posted range
- Missing relevant experience for critical requirements

List any developers with concerns and explain each flag.`;
  }

  // No mapping — pass the raw query through
  return rawQuery;
}

// ── Gemini API Caller ───────────────────────────────────────────

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
    finishReason?: string;
  }>;
  error?: {
    message: string;
    code: number;
  };
}

/**
 * Calls Gemini 1.5 Flash with the system prompt + conversation history.
 * Returns the model's text response.
 *
 * Security: The API key is only accessed server-side via env var.
 * No user input is ever interpolated into the API URL.
 */
export async function callGemini(
  systemPrompt: string,
  conversationHistory: ChatMessage[],
  userQuery: string
): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Set it in your environment variables."
    );
  }

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: systemPrompt }],
        },
        contents: [
          ...conversationHistory,
          { role: "user", parts: [{ text: userQuery }] },
        ],
        generationConfig: {
          maxOutputTokens: 4096,
          temperature: 0.3,
          // Low temperature → consistent, analytical, deterministic responses
          topP: 0.8,
          topK: 40,
        },
        safetySettings: [
          {
            category: "HARM_CATEGORY_HARASSMENT",
            threshold: "BLOCK_MEDIUM_AND_ABOVE",
          },
          {
            category: "HARM_CATEGORY_HATE_SPEECH",
            threshold: "BLOCK_MEDIUM_AND_ABOVE",
          },
          {
            category: "HARM_CATEGORY_SEXUALLY_EXPLICIT",
            threshold: "BLOCK_MEDIUM_AND_ABOVE",
          },
          {
            category: "HARM_CATEGORY_DANGEROUS_CONTENT",
            threshold: "BLOCK_MEDIUM_AND_ABOVE",
          },
        ],
      }),
    }
  );

  if (!response.ok) {
    const errorBody = await response.text();
    console.error("[NEBULA AI] Gemini API error:", response.status, errorBody);
    throw new Error(`Gemini API returned ${response.status}`);
  }

  const data: GeminiResponse = await response.json();

  if (data.error) {
    console.error("[NEBULA AI] Gemini error:", data.error.message);
    throw new Error(`Gemini error: ${data.error.message}`);
  }

  const text =
    data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }

  return text;
}
