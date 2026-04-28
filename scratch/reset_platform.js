import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing Supabase environment variables');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

const sql = `
-- 1. HARDEN CONSTRAINTS TO ALLOW CASCADING DELETION
-- This ensures that deleting a user also cleans up their projects, workspaces, and milestones.

-- Workspaces
ALTER TABLE public.workspaces 
DROP CONSTRAINT IF EXISTS workspaces_created_by_fkey;

ALTER TABLE public.workspaces
ADD CONSTRAINT workspaces_created_by_fkey 
FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE CASCADE;

-- Workspace Milestones
ALTER TABLE public.workspace_milestones
DROP CONSTRAINT IF EXISTS workspace_milestones_created_by_fkey;

ALTER TABLE public.workspace_milestones
ADD CONSTRAINT workspace_milestones_created_by_fkey 
FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE public.workspace_milestones
DROP CONSTRAINT IF EXISTS workspace_milestones_signed_off_by_fkey;

ALTER TABLE public.workspace_milestones
ADD CONSTRAINT workspace_milestones_signed_off_by_fkey 
FOREIGN KEY (signed_off_by) REFERENCES public.users(id) ON DELETE SET NULL;

-- Workspace Members (Harden the actor fields)
ALTER TABLE public.workspace_members
DROP CONSTRAINT IF EXISTS workspace_members_removed_by_fkey;

ALTER TABLE public.workspace_members
ADD CONSTRAINT workspace_members_removed_by_fkey 
FOREIGN KEY (removed_by) REFERENCES public.users(id) ON DELETE SET NULL;

-- 2. PERFORM THE HARD DELETE (RESET PHASE)
DELETE FROM public.users 
WHERE user_role != 'admin';

-- 3. FINAL VERIFICATION
SELECT count(*) as remaining_users FROM public.users;
`;

async function resetPlatform() {
  console.log('Starting platform reset...');
  
  // We use multiple calls because rpc or simple query might not handle multiple statements well if they are complex
  // But here we can use the 'postgres' functions if enabled, or just run them one by one.
  // Actually, Supabase JS doesn't have a direct 'sql' method. We usually use RPC for this or the Dashboard.
  // Since we don't have an RPC for raw SQL, we might need another way.
  
  console.log('Please run the following SQL in your Supabase Dashboard SQL Editor to ensure full permissions:');
  console.log(sql);
}

resetPlatform();
