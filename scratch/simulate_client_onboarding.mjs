import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

const targetUserId = 'd13622b9-2159-44fb-ac88-22f9de142b02';

async function simulateClientOnboarding() {
    console.log(`Simulating Client Onboarding for user: ${targetUserId}`);

    // Step 2: Create client profile
    console.log("Step 2: Creating client profile...");
    const { error: profileErr } = await supabase
        .from('client_profiles')
        .upsert({
            user_id:             targetUserId, 
            display_name:        "Ravi Client",
            company_name:        "Ravi Corp",
            industry:            "fintech",
            company_size:        "1-10",
            tagline:             "Best Fintech Corp",
            position_in_company: "CEO",
            location:            "Remote",
            timezone:            "Asia/Kolkata",
            profile_visibility:  "developers_only",
            updated_at:          new Date().toISOString()
        }, { onConflict: 'user_id' });

    if (profileErr) {
        console.error("STEP 2 FAILED!");
        console.error(profileErr);
        return;
    }
    console.log("Step 2 Success.");

    // Step 3: Finalize user record
    console.log("Step 3: Finalizing user record...");
    const updatePayload = {
        full_name:          "Ravi Client",
        username:           "ravi247_client",
        user_role:          "client",
        role_selected_at:   new Date().toISOString(),
        role_locked:        true,
        onboarding_done:    true,
        email:              "jairamgupta222@gmail.com"
    };

    const { data, error } = await supabase
        .from('users')
        .update(updatePayload)
        .eq('id', targetUserId)
        .select();

    if (error) {
        console.error("STEP 3 FAILED!");
        console.error(error);
    } else {
        console.log("STEP 3 SUCCESSFUL!");
        console.log("Updated Data:", JSON.stringify(data, null, 2));
    }
}

simulateClientOnboarding();
