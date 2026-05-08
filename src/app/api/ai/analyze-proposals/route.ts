/**
 * ═══════════════════════════════════════════════════════════════
 * DEVOCEAN — AI Proposal Analysis API Route
 * POST /api/ai/analyze-proposals
 * ═══════════════════════════════════════════════════════════════
 *
 * Security layers (defense-in-depth):
 *   1. Clerk auth — must be signed in
 *   2. Role check — must be a client (not developer)
 *   3. Ownership check — must own the hiring post
 *   4. Input validation — query length, UUID format
 *   5. Data sanitisation — only public fields sent to Gemini
 *   6. RLS — Supabase admin client used intentionally so AI
 *      can read all proposals for the post (authorised above)
 *   7. Rate limiting — prevents API abuse
 * ═══════════════════════════════════════════════════════════════
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { createAdminClient } from "@/lib/supabase/server";
import {
  buildDeveloperContext,
  buildSystemPrompt,
  callGemini,
  mapQueryToPrompt,
  type ChatMessage,
  type DeveloperContext,
  type HiringPostContext,
} from "@/lib/ai/proposalAnalyzer";

// ── Input Schema ────────────────────────────────────────────────

interface AnalyzeRequest {
  post_id: string;
  query: string;
  session_id?: string;
  session_messages?: ChatMessage[];
}

// ── UUID Validator ──────────────────────────────────────────────

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidUUID(value: string): boolean {
  return UUID_REGEX.test(value);
}

// ── Simple In-Memory Rate Limiter ───────────────────────────────

const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_MAX = 20; // requests per window
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(userId);

  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(userId, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }

  if (entry.count >= RATE_LIMIT_MAX) {
    return false;
  }

  entry.count++;
  return true;
}

// ── POST Handler ────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    // ────────────────────────────────────────────────────────
    // STEP 1: Authenticate via Clerk
    // ────────────────────────────────────────────────────────
    const { userId: clerkId } = await auth();

    if (!clerkId) {
      return NextResponse.json(
        { error: "Unauthorized", message: "You must be signed in." },
        { status: 401 }
      );
    }

    const supabase = await createAdminClient() as any;

    // ────────────────────────────────────────────────────────
    // STEP 2: Verify user role = 'client'
    // ────────────────────────────────────────────────────────
    const { data: rawUser, error: userError } = await supabase
      .from("users")
      .select("id, user_role, full_name")
      .eq("clerk_id", clerkId)
      .single();

    const currentUser: any = rawUser;

    if (userError || !currentUser) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    if ((currentUser as any).user_role !== "client") {
      return NextResponse.json(
        {
          error: "Forbidden",
          message: "Only clients can use the AI proposal analyzer.",
        },
        { status: 403 }
      );
    }

    // ────────────────────────────────────────────────────────
    // STEP 3: Rate limit check
    // ────────────────────────────────────────────────────────
    if (!checkRateLimit(currentUser.id)) {
      return NextResponse.json(
        {
          error: "Rate limit exceeded",
          message:
            "You've reached the maximum number of AI queries this hour. Please try again later.",
        },
        { status: 429 }
      );
    }

    // ────────────────────────────────────────────────────────
    // STEP 4: Parse and validate request body
    // ────────────────────────────────────────────────────────
    let body: AnalyzeRequest;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON body" },
        { status: 400 }
      );
    }

    const { post_id, query, session_id, session_messages } = body;

    if (!post_id || !isValidUUID(post_id)) {
      return NextResponse.json(
        { error: "Invalid or missing post_id. Must be a valid UUID." },
        { status: 400 }
      );
    }

    if (!query || typeof query !== "string" || query.trim().length === 0) {
      return NextResponse.json(
        { error: "Query is required and must be a non-empty string." },
        { status: 400 }
      );
    }

    if (query.length > 500) {
      return NextResponse.json(
        { error: "Query must be 500 characters or fewer." },
        { status: 400 }
      );
    }

    // Sanitise session messages — only allow safe roles
    const safeHistory: ChatMessage[] = (session_messages ?? [])
      .filter(
        (msg) =>
          (msg.role === "user" || msg.role === "model") &&
          Array.isArray(msg.parts) &&
          msg.parts.every(
            (p) => typeof p.text === "string" && p.text.length <= 10000
          )
      )
      .slice(-20); // Keep only last 20 messages to prevent token bombing

    // ────────────────────────────────────────────────────────
    // STEP 5: Verify client owns this hiring post
    // ────────────────────────────────────────────────────────
    const { data: post, error: postError } = await supabase
      .from("hiring_posts")
      .select(
        `id, client_id, title, short_summary, full_description,
         required_skills, budget_type, budget_min, budget_max,
         budget_currency, project_deadline, status`
      )
      .eq("id", post_id)
      .single();

    if (postError || !post) {
      return NextResponse.json(
        { error: "Hiring post not found." },
        { status: 404 }
      );
    }

    if (post.client_id !== currentUser.id) {
      return NextResponse.json(
        {
          error: "Forbidden",
          message: "You can only analyze proposals for your own hiring posts.",
        },
        { status: 403 }
      );
    }

    // ────────────────────────────────────────────────────────
    // STEP 6: Fetch ALL submitted proposals for this post
    // ────────────────────────────────────────────────────────
    const { data: proposals, error: proposalError } = await supabase
      .from("developer_proposals")
      .select("id, developer_id, status")
      .eq("post_id", post_id)
      .in("status", ["submitted", "approved"])
      .order("created_at", { ascending: true })
      .limit(10);

    if (proposalError) {
      console.error("[DEVOCEAN AI] Failed to fetch proposals:", proposalError);
      return NextResponse.json(
        { error: "Failed to fetch proposals." },
        { status: 500 }
      );
    }

    if (!proposals || proposals.length === 0) {
      return NextResponse.json({
        response:
          "There are no proposals submitted for this hiring post yet. Once developers submit proposals, you can use AI to analyze and compare them.",
        session_id: session_id || null,
        proposal_count: 0,
      });
    }

    // ────────────────────────────────────────────────────────
    // STEP 7: Build developer context for EACH proposal
    //         (parallel fetches for performance)
    // ────────────────────────────────────────────────────────
    const contextPromises = proposals.map((p: any) =>
      buildDeveloperContext(p.developer_id, p.id)
    );

    const rawContexts = await Promise.all(contextPromises);

    // Filter out nulls (proposals where developer data couldn't be loaded)
    const contexts: DeveloperContext[] = rawContexts.filter(
      (ctx): ctx is DeveloperContext => ctx !== null
    );

    if (contexts.length === 0) {
      return NextResponse.json({
        response:
          "Unable to load developer data for the submitted proposals. Please try again.",
        session_id: session_id || null,
        proposal_count: proposals.length,
      });
    }

    // ────────────────────────────────────────────────────────
    // STEP 8: Build the system prompt
    // ────────────────────────────────────────────────────────
    const postContext: HiringPostContext = {
      id: post.id,
      title: post.title,
      short_summary: post.short_summary,
      full_description: post.full_description ?? null,
      required_skills: post.required_skills ?? null,
      budget_type: post.budget_type ?? null,
      budget_min: post.budget_min ? Number(post.budget_min) : null,
      budget_max: post.budget_max ? Number(post.budget_max) : null,
      budget_currency: post.budget_currency ?? "INR",
      project_deadline: post.project_deadline ?? null,
    };

    const systemPrompt = buildSystemPrompt(postContext, contexts);

    // ────────────────────────────────────────────────────────
    // STEP 9: Map the query through pre-built prompts
    // ────────────────────────────────────────────────────────
    const mappedQuery = mapQueryToPrompt(query.trim());

    // ────────────────────────────────────────────────────────
    // STEP 10: Call Gemini 1.5 Flash
    // ────────────────────────────────────────────────────────
    let aiResponseText: string;
    try {
      aiResponseText = await callGemini(systemPrompt, safeHistory, mappedQuery);
    } catch (err: any) {
      console.error("[DEVOCEAN AI] Gemini call failed:", err);
      return NextResponse.json(
        {
          error: "AI analysis failed",
          message: err.message || "The AI service is temporarily unavailable. Please try again in a few moments.",
        },
        { status: 502 }
      );
    }

    // ────────────────────────────────────────────────────────
    // STEP 11: Save conversation to ai_chat_sessions
    // ────────────────────────────────────────────────────────
    const updatedMessages: ChatMessage[] = [
      ...safeHistory,
      { role: "user", parts: [{ text: query }] },
      { role: "model", parts: [{ text: aiResponseText }] },
    ];

    let finalSessionId = session_id;

    if (session_id && isValidUUID(session_id)) {
      // Update existing session
      const { error: updateError } = await supabase
        .from("ai_chat_sessions")
        .update({
          messages: updatedMessages as unknown as Record<string, unknown>[],
          updated_at: new Date().toISOString(),
        })
        .eq("id", session_id)
        .eq("client_id", currentUser.id); // Ownership guard

      if (updateError) {
        console.error(
          "[DEVOCEAN AI] Failed to update chat session:",
          updateError
        );
      }
    } else {
      // Create new session
      const { data: newSession, error: insertError } = await supabase
        .from("ai_chat_sessions")
        .insert({
          client_id: currentUser.id,
          post_id: post_id,
          messages: updatedMessages as unknown as Record<string, unknown>[],
        })
        .select("id")
        .single();

      if (insertError) {
        console.error(
          "[DEVOCEAN AI] Failed to create chat session:",
          insertError
        );
      } else {
        finalSessionId = newSession?.id ?? null;
      }
    }

    // ────────────────────────────────────────────────────────
    // STEP 12: Return response
    // ────────────────────────────────────────────────────────
    return NextResponse.json({
      response: aiResponseText,
      session_id: finalSessionId || null,
      proposal_count: contexts.length,
      post_status: post.status,
    });
  } catch (err) {
    console.error("[DEVOCEAN AI] Unexpected error:", err);
    return NextResponse.json(
      {
        error: "Internal Server Error",
        message: "An unexpected error occurred. Please try again.",
      },
      { status: 500 }
    );
  }
}
