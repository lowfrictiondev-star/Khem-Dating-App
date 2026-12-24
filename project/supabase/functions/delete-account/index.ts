import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    console.log("delete-account: Starting account deletion request");

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      console.error("delete-account: No authorization header");
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const supabaseServiceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceRoleKey) {
      console.error("delete-account: Missing environment variables");
      return new Response(
        JSON.stringify({ error: "Server configuration error" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const anonClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: userError } = await anonClient.auth.getUser();

    if (userError || !user) {
      console.error("delete-account: Invalid user token", userError?.message);
      return new Response(
        JSON.stringify({ error: "Invalid or expired token" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const userId = user.id;
    console.log("delete-account: Authenticated user:", userId);

    const adminClient = createClient(supabaseUrl, supabaseServiceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    console.log("delete-account: Step 1 - Fetching profile photos for storage cleanup");
    const { data: photos, error: photosError } = await adminClient
      .from("profile_photos")
      .select("file_path")
      .eq("profile_id", userId);

    if (photosError) {
      console.error("delete-account: Error fetching photos:", photosError.message);
    }

    if (photos && photos.length > 0) {
      console.log("delete-account: Step 2 - Deleting", photos.length, "storage objects");
      const filePaths = photos.map((p) => p.file_path).filter(Boolean);

      if (filePaths.length > 0) {
        const { error: storageError } = await adminClient.storage
          .from("profile-photos")
          .remove(filePaths);

        if (storageError) {
          console.error("delete-account: Storage deletion error:", storageError.message);
        } else {
          console.log("delete-account: Storage objects deleted successfully");
        }
      }
    } else {
      console.log("delete-account: No photos to delete from storage");
    }

    console.log("delete-account: Step 3 - Deleting messages");
    const { error: messagesError } = await adminClient
      .from("messages")
      .delete()
      .eq("sender_id", userId);
    if (messagesError) {
      console.error("delete-account: Messages deletion error:", messagesError.message);
    }

    console.log("delete-account: Step 4 - Deleting conversations (via matches cascade)");

    console.log("delete-account: Step 5 - Deleting matches");
    const { error: matchesError1 } = await adminClient
      .from("matches")
      .delete()
      .eq("profile1_id", userId);
    if (matchesError1) {
      console.error("delete-account: Matches (profile1) deletion error:", matchesError1.message);
    }

    const { error: matchesError2 } = await adminClient
      .from("matches")
      .delete()
      .eq("profile2_id", userId);
    if (matchesError2) {
      console.error("delete-account: Matches (profile2) deletion error:", matchesError2.message);
    }

    console.log("delete-account: Step 6 - Deleting user_interactions");
    const { error: interactionsError1 } = await adminClient
      .from("user_interactions")
      .delete()
      .eq("from_profile_id", userId);
    if (interactionsError1) {
      console.error("delete-account: Interactions (from) deletion error:", interactionsError1.message);
    }

    const { error: interactionsError2 } = await adminClient
      .from("user_interactions")
      .delete()
      .eq("to_profile_id", userId);
    if (interactionsError2) {
      console.error("delete-account: Interactions (to) deletion error:", interactionsError2.message);
    }

    console.log("delete-account: Step 7 - Deleting proximity_encounters");
    const { error: encountersError1 } = await adminClient
      .from("proximity_encounters")
      .delete()
      .eq("profile1_id", userId);
    if (encountersError1) {
      console.error("delete-account: Encounters (profile1) deletion error:", encountersError1.message);
    }

    const { error: encountersError2 } = await adminClient
      .from("proximity_encounters")
      .delete()
      .eq("profile2_id", userId);
    if (encountersError2) {
      console.error("delete-account: Encounters (profile2) deletion error:", encountersError2.message);
    }

    console.log("delete-account: Step 8 - Deleting profile_photos (DB records)");
    const { error: photosDbError } = await adminClient
      .from("profile_photos")
      .delete()
      .eq("profile_id", userId);
    if (photosDbError) {
      console.error("delete-account: Profile photos DB deletion error:", photosDbError.message);
    }

    console.log("delete-account: Step 9 - Deleting dating_preferences");
    const { error: prefsError } = await adminClient
      .from("dating_preferences")
      .delete()
      .eq("profile_id", userId);
    if (prefsError) {
      console.error("delete-account: Dating preferences deletion error:", prefsError.message);
    }

    console.log("delete-account: Step 10 - Deleting notification_settings");
    const { error: notifError } = await adminClient
      .from("notification_settings")
      .delete()
      .eq("profile_id", userId);
    if (notifError) {
      console.error("delete-account: Notification settings deletion error:", notifError.message);
    }

    console.log("delete-account: Step 11 - Deleting privacy_settings");
    const { error: privacyError } = await adminClient
      .from("privacy_settings")
      .delete()
      .eq("profile_id", userId);
    if (privacyError) {
      console.error("delete-account: Privacy settings deletion error:", privacyError.message);
    }

    console.log("delete-account: Step 12 - Deleting private_zones");
    const { error: zonesError } = await adminClient
      .from("private_zones")
      .delete()
      .eq("profile_id", userId);
    if (zonesError) {
      console.error("delete-account: Private zones deletion error:", zonesError.message);
    }

    console.log("delete-account: Step 13 - Deleting profile");
    const { error: profileError } = await adminClient
      .from("profiles")
      .delete()
      .eq("id", userId);
    if (profileError) {
      console.error("delete-account: Profile deletion error:", profileError.message);
      return new Response(
        JSON.stringify({ error: "Failed to delete profile: " + profileError.message }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    console.log("delete-account: Step 14 - Deleting auth user");
    const { error: authDeleteError } = await adminClient.auth.admin.deleteUser(userId);
    if (authDeleteError) {
      console.error("delete-account: Auth user deletion error:", authDeleteError.message);
      return new Response(
        JSON.stringify({ error: "Failed to delete auth user: " + authDeleteError.message }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    console.log("delete-account: Account deletion completed successfully for user:", userId);

    return new Response(
      JSON.stringify({ success: true, message: "Account deleted successfully" }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("delete-account: Unexpected error:", error);
    return new Response(
      JSON.stringify({ error: "An unexpected error occurred" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
