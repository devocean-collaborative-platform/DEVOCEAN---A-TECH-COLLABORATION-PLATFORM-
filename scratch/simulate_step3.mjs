import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

const targetUserId = 'dc757cbb-2f9a-4cc6-bcf0-f2759ecb3cf7';

async function simulateStep3() {
    console.log(`Simulating Step 3 update for user: ${targetUserId}`);

    const updatePayload = {
        full_name:          "Abhishek Test",
        username:           "abhishek247_test",
        primary_profession: "Full Stack Developer",
        tagline:            "Building awesome things",
        about:              "I am a developer testing the onboarding system.",
        current_status:     "open",
        primary_domain:     "web",
        avatar_url:         "https://example.com/avatar.png",
        email:              "jairam0578gupta@gmail.com",
        user_role:          "developer",
        role_selected_at:   new Date().toISOString(),
        role_locked:        true,
        onboarding_done:    true,
    };

    const { data, error } = await supabase
        .from('users')
        .update(updatePayload)
        .eq('id', targetUserId)
        .select();

    if (error) {
        console.error("UPDATE FAILED!");
        console.error("Error Message:", error.message);
        console.error("Error Code:", error.code);
        console.error("Error Details:", error.details);
        console.error("Error Hint:", error.hint);
    } else {
        console.log("UPDATE SUCCESSFUL!");
        console.log("Updated Data:", JSON.stringify(data, null, 2));
    }
}

simulateStep3();
