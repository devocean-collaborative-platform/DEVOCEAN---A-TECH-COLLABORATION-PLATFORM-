"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export interface DeveloperProposalDetailed {
  id: string;
  post_id: string;
  developer_id: string;
  expertise_summary: string;
  what_i_will_build: string;
  relevant_experience: string | null;
  timeline_days: number;
  budget_expectation: number | null;
  budget_currency: string;
  budget_notes: string | null;
  tech_stack_for_this: string[];
  status: "submitted" | "approved" | "rejected";
  created_at: string;
  developer?: {
    id: string;
    display_name?: string;
    full_name?: string;
    avatar_url?: string;
    is_verified?: boolean;
  } | null;
}

export function useProposals(postId: string | null) {
  const [proposals, setProposals] = useState<DeveloperProposalDetailed[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!postId) {
      setProposals([]);
      setIsLoading(false);
      return;
    }

    const supabase = createClient();
    let isMounted = true;

    const fetchProposals = async () => {
      setIsLoading(true);
      try {
        const { data, error: fetchError } = await (supabase as any)
          .from("developer_proposals")
          .select(`
            *,
            developer:users!developer_proposals_developer_id_fkey (
              id,
              full_name,
              avatar_url,
              is_verified
            )
          `)
          .eq("post_id", postId)
          .order("created_at", { ascending: false });

        if (fetchError) throw fetchError;

        if (isMounted) {
          // Normalize developer info depending on the 'users' table structure
          setProposals(data as any);
          setError(null);
        }
      } catch (err: any) {
        if (isMounted) {
          console.error("Error fetching proposals:", err);
          setError(err);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchProposals();

    const channel = supabase
      .channel(`proposals_channel_${postId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "developer_proposals",
          filter: `post_id=eq.${postId}`
        },
        () => {
          fetchProposals();
        }
      )
      .subscribe();

    return () => {
      isMounted = false;
      supabase.removeChannel(channel);
    };
  }, [postId]);

  return { proposals, isLoading, error };
}
