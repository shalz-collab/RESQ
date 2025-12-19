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
    const { phone, role } = await req.json();
    
    if (!phone || !role) {
      return new Response(
        JSON.stringify({ error: "Phone and role are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Check if user exists with this phone and role
    const { data: user, error: userError } = await supabase
      .from("verified_users")
      .select("*")
      .eq("phone", phone)
      .eq("role", role)
      .single();

    if (userError || !user) {
      return new Response(
        JSON.stringify({ 
          error: `No verified ${role} found with this phone number. Please contact administrator.` 
        }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get Twilio Verify credentials
    const twilioSid = Deno.env.get("TWILIO_ACCOUNT_SID");
    const twilioToken = Deno.env.get("TWILIO_AUTH_TOKEN");
    const verifyServiceSid = Deno.env.get("TWILIO_VERIFY_SERVICE_SID");

    if (twilioSid && twilioToken && verifyServiceSid) {
      try {
        // Use Twilio Verify API
        const verifyUrl = `https://verify.twilio.com/v2/Services/${verifyServiceSid}/Verifications`;
        const authHeader = btoa(`${twilioSid}:${twilioToken}`);

        const response = await fetch(verifyUrl, {
          method: "POST",
          headers: {
            "Authorization": `Basic ${authHeader}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams({
            To: phone,
            Channel: "sms",
          }),
        });

        const result = await response.json();
        
        if (!response.ok) {
          console.error("Twilio Verify error:", result);
          return new Response(
            JSON.stringify({ error: result.message || "Failed to send verification" }),
            { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        console.log("Twilio Verify SMS sent successfully to", phone, "status:", result.status);

        return new Response(
          JSON.stringify({
            success: true,
            message: "OTP sent successfully via SMS",
            user: {
              id: user.id,
              name: user.name,
              role: user.role,
              organization_name: user.organization_name,
            },
          }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      } catch (smsError) {
        console.error("Twilio Verify failed:", smsError);
        return new Response(
          JSON.stringify({ error: "Failed to send SMS. Please try again." }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    } else {
      console.log("Twilio Verify not configured - missing credentials");
      
      // Demo mode fallback - generate local OTP
      const otp = Math.floor(100000 + Math.random() * 900000).toString();
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

      await supabase.from("otp_codes").insert({
        phone,
        code: otp,
        expires_at: expiresAt.toISOString(),
      });

      return new Response(
        JSON.stringify({
          success: true,
          message: "OTP sent (demo mode)",
          user: {
            id: user.id,
            name: user.name,
            role: user.role,
            organization_name: user.organization_name,
          },
          demo_otp: otp,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
  } catch (error: unknown) {
    console.error("Error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
