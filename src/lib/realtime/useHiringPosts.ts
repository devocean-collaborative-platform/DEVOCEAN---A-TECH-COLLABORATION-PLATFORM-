"use client";

import { useEffect, useState, useRef } from "react";
import { createClient } from "@/lib/supabase/client";

export interface HiringPostDetailed {
  id: string;
  client_id: string;
  title: string;
  short_summary: string;
  full_description: string | null;
  required_skills: string[];
  project_deadline: string | null;
  budget_type: string | null;
  budget_min: number | null;
  budget_max: number | null;
  budget_currency: string;
  status: "open" | "approved" | "closed" | "expired";
  like_count: number;
  proposal_count: number;
  view_count: number;
  created_at: string;
  expires_at: string;
  approved_developer_id: string | null;
  client_profiles?: {
    display_name: string;
    avatar_url: string | null;
    is_verified: boolean;
    company_name: string | null;
    avg_developer_rating: number | null;
    total_completed: number;
  } | null;
  is_liked_by_me?: boolean;
}

interface UseHiringPostsOptions {
  clientId?: string | null;     // Filter by client
  openOnly?: boolean;           // Only fetch 'open' or 'approved' posts (for developers)
  currentUserId?: string | null; // To check is_liked_by_me
}

export function useHiringPosts(options: UseHiringPostsOptions = {}) {
  const [posts, setPosts] = useState<HiringPostDetailed[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const optionsRef = useRef(options);
  useEffect(() => {
    optionsRef.current = options;
  }, [options.clientId, options.openOnly, options.currentUserId]);

  useEffect(() => {
    const supabase = createClient();
    let isMounted = true;

    const fetchPosts = async () => {
      setIsLoading(true);
      try {
        let selectQuery = "*";
        if (optionsRef.current.currentUserId) {
          selectQuery += ", hiring_post_likes(id)";
        }

        let query = supabase
          .from("hiring_posts")
          .select(selectQuery)
          .order("created_at", { ascending: false });

        if (optionsRef.current.currentUserId) {
          // This filters the joined hiring_post_likes table to only include the current user's like
          query = query.filter("hiring_post_likes.user_id", "eq", optionsRef.current.currentUserId);
        }

        if (optionsRef.current.clientId) {
          query = query.eq("client_id", optionsRef.current.clientId);
        }
        if (optionsRef.current.openOnly) {
          query = query.in("status", ["open", "approved"]);
        }

        // 1. Fetch Posts
        const { data: posts, error: fetchError } = await query;
        
        if (fetchError) throw fetchError;
        
        if (isMounted && posts) {
          let combinedData = posts;

          // 2. Fetch all unique client profiles for these posts in one go
          const clientIds = [...new Set(posts.map((p: any) => p.client_id))];
          
          if (clientIds.length > 0) {
            const { data: profiles } = await supabase
              .from("client_profiles")
              .select(`
                user_id,
                display_name,
                avatar_url,
                is_verified,
                company_name,
                avg_developer_rating,
                total_completed
              `)
              .in("user_id", clientIds);

            if (profiles) {
              combinedData = posts.map((post: any) => ({
                ...post,
                client_profiles: profiles.find((pr: any) => pr.user_id === post.client_id)
              }));
            }
          }

          const processedData = (combinedData as any[] || []).map(post => ({
            ...post,
            is_liked_by_me: post.hiring_post_likes && post.hiring_post_likes.length > 0
          }));
          setPosts(processedData as unknown as HiringPostDetailed[]);
          setError(null);
        }
      } catch (err: any) {
        if (isMounted) {
          console.error("Error fetching hiring posts:", err);
          setError(err);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchPosts();

    // Subscribe to realtime changes
    // If filtering by client, we can filter the channel, but realtime subscriptions on views/joins
    // don't bring the joined data automatically. We'll listen for changes and re-fetch, or carefully merge.
    // Given the complexity of joins, re-fetching the specific row or simply re-fetching the list is safer.
    const channel = supabase
      .channel(`hiring_posts_channel_${options.clientId || "all"}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "hiring_posts",
          filter: options.clientId ? `client_id=eq.${options.clientId}` : undefined
        },
        () => {
          // On any change (insert/update/delete), re-fetch to ensure joined data is correct
          fetchPosts();
        }
      )
      .subscribe();

    return () => {
      isMounted = false;
      supabase.removeChannel(channel);
    };
  }, [options.clientId, options.openOnly, options.currentUserId]);

  return { posts, isLoading, error };
}
