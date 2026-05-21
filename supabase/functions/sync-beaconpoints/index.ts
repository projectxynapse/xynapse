import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

type BeaconPoint = {
  id: string;
  game_code: string;
  left_pct: number;
  top_pct: number;
  width_pct: number;
  height_pct: number;
  answer: string;
};

serve(async (req) => {
  try {
    if (req.method !== "POST") {
      return new Response("Method not allowed", { status: 405 });
    }

    const syncToken = req.headers.get("x-sync-token");
    const expectedToken = Deno.env.get("SYNC_TOKEN");

    if (!expectedToken || syncToken !== expectedToken) {
      return new Response("Unauthorized", { status: 401 });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !serviceRoleKey) {
      return new Response("Missing Supabase env vars", { status: 500 });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const body = await req.json();
    const points = body.points as BeaconPoint[];

    if (!Array.isArray(points)) {
      return new Response("Invalid payload: points must be an array", {
        status: 400,
      });
    }

    const cleanPoints = points.map((p) => ({
      id: String(p.id).trim(),
      game_code: String(p.game_code).trim().toLowerCase(),
      left_pct: Number(p.left_pct),
      top_pct: Number(p.top_pct),
      width_pct: Number(p.width_pct),
      height_pct: Number(p.height_pct),
      answer: String(p.answer).trim(),
    }));

    for (const p of cleanPoints) {
      if (
        !p.id ||
        !p.game_code ||
        Number.isNaN(p.left_pct) ||
        Number.isNaN(p.top_pct) ||
        Number.isNaN(p.width_pct) ||
        Number.isNaN(p.height_pct) ||
        !p.answer
      ) {
        return new Response(
          JSON.stringify({
            error: "Invalid beacon point row",
            row: p,
          }),
          {
            status: 400,
            headers: { "Content-Type": "application/json" },
          }
        );
      }
    }

    const gameCodes = [...new Set(cleanPoints.map((p) => p.game_code))];

    const { error: deleteError } = await supabase
      .from("beaconpoints")
      .delete()
      .in("game_code", gameCodes);

    if (deleteError) throw deleteError;

    const { error: insertError } = await supabase
      .from("beaconpoints")
      .insert(cleanPoints);

    if (insertError) throw insertError;

    return new Response(
      JSON.stringify({
        ok: true,
        synced: cleanPoints.length,
        game_codes: gameCodes,
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: String(err?.message ?? err),
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
});