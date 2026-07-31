-- =============================================================================
-- DEVOCEAN: Security & Performance Hardening
-- Migration: 20260801000000_fix_security_rls_and_performance.sql
-- =============================================================================

-- SECTION 1: Fix CRITICAL Security Definer Views
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_views WHERE schemaname='public' AND viewname='workspace_subscription_status') THEN
    EXECUTE 'ALTER VIEW public.workspace_subscription_status SET (security_invoker = true)';
  END IF;
END $$;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_views WHERE schemaname='public' AND viewname='public_platform_reviews') THEN
    EXECUTE 'ALTER VIEW public.public_platform_reviews SET (security_invoker = true)';
  END IF;
END $$;

-- SECTION 2: Auth RLS Initialization Plan indexes
CREATE INDEX IF NOT EXISTS idx_users_clerk_id ON public.users (clerk_id);
CREATE INDEX IF NOT EXISTS idx_client_profiles_user_id ON public.client_profiles (user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications (user_id);
CREATE INDEX IF NOT EXISTS idx_hiring_posts_client_id ON public.hiring_posts (client_id);
CREATE INDEX IF NOT EXISTS idx_pr_review_threads_workspace_id ON public.pr_review_threads (workspace_id);
CREATE INDEX IF NOT EXISTS idx_pr_review_comments_workspace_id ON public.pr_review_comments (workspace_id);
CREATE INDEX IF NOT EXISTS idx_pr_review_comments_thread_id ON public.pr_review_comments (thread_id);
CREATE INDEX IF NOT EXISTS idx_workspace_members_workspace_user ON public.workspace_members (workspace_id, user_id);
CREATE INDEX IF NOT EXISTS idx_workspace_members_user_id ON public.workspace_members (user_id);

-- SECTION 3: Disk IO hot-path indexes
CREATE INDEX IF NOT EXISTS idx_users_username ON public.users (username);
CREATE INDEX IF NOT EXISTS idx_users_primary_domain ON public.users (primary_domain);
CREATE INDEX IF NOT EXISTS idx_users_current_status ON public.users (current_status);
CREATE INDEX IF NOT EXISTS idx_users_user_role ON public.users (user_role);
CREATE INDEX IF NOT EXISTS idx_workspaces_workspace_status ON public.workspaces (workspace_status);
CREATE INDEX IF NOT EXISTS idx_platform_reviews_featured ON public.platform_reviews (is_featured DESC, created_at DESC) WHERE status = 'approved';
CREATE INDEX IF NOT EXISTS idx_expertise_hub_posts_owner_id ON public.expertise_hub_posts (owner_id);
CREATE INDEX IF NOT EXISTS idx_expertise_hub_posts_status_created ON public.expertise_hub_posts (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_workspace_subscriptions_workspace_id ON public.workspace_subscriptions (workspace_id);
CREATE INDEX IF NOT EXISTS idx_workspace_subscriptions_workspace_status ON public.workspace_subscriptions (workspace_id, status);
CREATE INDEX IF NOT EXISTS idx_saved_profiles_user_id ON public.saved_profiles (user_id);
CREATE INDEX IF NOT EXISTS idx_opinions_user_id_created_at ON public.opinions (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications (user_id, is_read, created_at DESC);
