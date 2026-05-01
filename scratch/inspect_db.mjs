import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function inspectUsersTable() {
    console.log("Checking users table structure and constraints...");
    
    // Check for triggers
    const { data: triggers, error: triggerErr } = await supabase.rpc('get_triggers', { table_name: 'users' });
    if (triggerErr) {
        // If RPC doesn't exist, try a raw query via a dummy update or just skip
        console.log("Could not fetch triggers via RPC, trying direct query...");
        const { data: trigQuery, error: trigQueryErr } = await supabase.from('pg_trigger').select('tgname').limit(1);
        if (trigQueryErr) console.log("Direct pg_trigger query failed (expected if no permissions).");
    } else {
        console.log("Triggers on users:", triggers);
    }

    // Check recent users
    const { data: users, error: userErr } = await supabase
        .from('users')
        .select('id, email, username, user_role, onboarding_done, role_locked, created_at')
        .order('created_at', { ascending: false })
        .limit(5);

    if (userErr) console.error("Error fetching users:", userErr);
    else console.log("Recent users:", JSON.stringify(users, null, 2));

    // Check for any user with onboarding_done = false but role_locked = true
    const { data: stuckUsers, error: stuckErr } = await supabase
        .from('users')
        .select('id, email, username')
        .eq('onboarding_done', false)
        .eq('role_locked', true);
    
    if (stuckErr) console.error("Error fetching stuck users:", stuckErr);
    else console.log("Users stuck in onboarding (role_locked but not done):", stuckUsers);
}

inspectUsersTable();
