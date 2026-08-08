import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

const jsonResponse = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: corsHeaders,
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const authHeader = req.headers.get("Authorization") || "";

    if (!authHeader) {
      return jsonResponse({ error: "Missing token" }, 401);
    }

    const token = authHeader.replace("Bearer ", "");

    const client = createClient(supabaseUrl, serviceRoleKey, {
      global: {
        headers: { Authorization: authHeader },
      },
    });

    const { data: userData, error: userError } = await client.auth.getUser(token);

    if (userError || !userData?.user) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const user = userData.user;

    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return jsonResponse({ error: "Invalid request body" }, 400);
    }

    const payload = {
      name: body.name || "Untitled",
      location: body.location || "",
      price: Number(String(body.price ?? "0").replace(/[^0-9]/g, "")) || 0,
      area: Number(String(body.area ?? "0").replace(/[^0-9]/g, "")) || 0,
      description: body.description || "",
      image_url: body.image_url || null,
      highlight_feature: body.highlight_feature || "",
      room_breakdown: body.room_breakdown || {},
      status: body.status || "available",
      owner_id: user.id,
      updated_at: new Date().toISOString(),
    };

    console.log("save-apartment payload", JSON.stringify(payload));

    // Use service role client (no AbortController) for reliable insert
    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const apartmentId = typeof body.id === "string" && body.id.trim() ? body.id.trim() : null;

    if (apartmentId) {
      const { data, error } = await adminClient
        .from("apartments")
        .update(payload)
        .eq("id", apartmentId)
        .eq("owner_id", user.id)
        .select("*")
        .maybeSingle();

      if (error) throw error;
      if (!data) return jsonResponse({ error: "Not found or access denied" }, 404);
      return jsonResponse({ apartment: data, mode: "updated" });
    }

    const { data, error } = await adminClient
      .from("apartments")
      .insert(payload)
      .select("*")
      .single();

    if (error) throw error;

    return jsonResponse({ apartment: data, mode: "created" }, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected error";
    console.error("save-apartment error", message);
    return jsonResponse({ error: message }, 500);
  }
});
