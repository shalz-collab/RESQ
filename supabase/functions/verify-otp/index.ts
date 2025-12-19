import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { phone, code, role } = await req.json();
    
    if (!phone || !code || !role) {
      return new Response(
        JSON.stringify({ error: "Phone, code, and role are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get Twilio Verify credentials
    const twilioSid = Deno.env.get("TWILIO_ACCOUNT_SID");
    const twilioToken = Deno.env.get("TWILIO_AUTH_TOKEN");
    const verifyServiceSid = Deno.env.get("TWILIO_VERIFY_SERVICE_SID");

    let verified = false;

    if (twilioSid && twilioToken && verifyServiceSid) {
      // Use Twilio Verify API to check the code
      try {
        const verifyCheckUrl = `https://verify.twilio.com/v2/Services/${verifyServiceSid}/VerificationCheck`;
        const authHeader = btoa(`${twilioSid}:${twilioToken}`);

        const response = await fetch(verifyCheckUrl, {
          method: "POST",
          headers: {
            "Authorization": `Basic ${authHeader}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams({
            To: phone,
            Code: code,
          }),
        });

        const result = await response.json();
        
        console.log("Twilio Verify check result:", result.status, result);

        if (!response.ok) {
          console.error("Twilio Verify check error:", result);
          return new Response(
            JSON.stringify({ error: result.message || "Verification failed" }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        verified = result.status === "approved";

        if (!verified) {
          return new Response(
            JSON.stringify({ error: "Invalid or expired OTP" }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      } catch (verifyError) {
        console.error("Twilio Verify check failed:", verifyError);
        return new Response(
          JSON.stringify({ error: "Verification service error" }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    } else {
      // Demo mode - check local OTP codes
      const { data: otpData, error: otpError } = await supabase
        .from("otp_codes")
        .select("*")
        .eq("phone", phone)
        .eq("code", code)
        .eq("used", false)
        .gte("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false })
        .limit(1)
        .single();

      if (otpError || !otpData) {
        return new Response(
          JSON.stringify({ error: "Invalid or expired OTP" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Mark OTP as used
      await supabase
        .from("otp_codes")
        .update({ used: true })
        .eq("id", otpData.id);

      verified = true;
    }

    // Get user details
    const { data: user, error: userError } = await supabase
      .from("verified_users")
      .select("*")
      .eq("phone", phone)
      .eq("role", role)
      .single();

    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: "User not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Update last active timestamp
    await supabase
      .from("verified_users")
      .update({ last_active_at: new Date().toISOString() })
      .eq("id", user.id);

    // Generate session token
    const sessionToken = btoa(JSON.stringify({
      userId: user.id,
      phone: user.phone,
      role: user.role,
      exp: Date.now() + 24 * 60 * 60 * 1000, // 24 hours
    }));

    return new Response(
      JSON.stringify({
        success: true,
        user: {
          id: user.id,
          name: user.name,
          phone: user.phone,
          role: user.role,
          organization_name: user.organization_name,
          is_available: user.is_available,
          current_lat: user.current_lat,
          current_lng: user.current_lng,
        },
        session_token: sessionToken,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    console.error("Error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
