// Supabase Edge Function "send-push" (deployed with verify_jwt = false).
// Called every minute by pg_cron. Sends due reminders from push_queue as Web Push.
// Secrets (Supabase → Edge Functions → Secrets, never in the repo):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, CRON_SECRET
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

webpush.setVapidDetails(
  Deno.env.get("VAPID_SUBJECT") ?? "https://crew-psr-wyvq.vercel.app",
  Deno.env.get("VAPID_PUBLIC_KEY")!,
  Deno.env.get("VAPID_PRIVATE_KEY")!,
);

Deno.serve(async (req) => {
  if (req.headers.get("x-cron-secret") !== Deno.env.get("CRON_SECRET")) {
    return new Response("forbidden", { status: 403 });
  }

  const now = Date.now();
  const { data: due, error } = await supabase
    .from("push_queue")
    .select("id, title, body, tag, send_at, push_subscriptions(id, endpoint, p256dh, auth)")
    .is("sent_at", null)
    .lte("send_at", new Date(now + 15_000).toISOString())
    .order("send_at")
    .limit(200);
  if (error) return new Response(error.message, { status: 500 });

  let sent = 0, dropped = 0;
  const deadSubs = new Set<string>();

  await Promise.all((due ?? []).map(async (row: any) => {
    const sub = row.push_subscriptions;
    const late = now - new Date(row.send_at).getTime() > 15 * 60_000;
    let err: string | null = null;
    if (!sub) err = "no subscription";
    else if (late) err = "expired";
    else {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify({ title: row.title, body: row.body, tag: row.tag, url: "/" }),
          { TTL: 900, urgency: "high" },
        );
        sent++;
      } catch (e: any) {
        err = `${e.statusCode ?? ""} ${e.body ?? e.message}`.slice(0, 300);
        if (e.statusCode === 404 || e.statusCode === 410) deadSubs.add(sub.id);
      }
    }
    if (err) dropped++;
    await supabase.from("push_queue").update({ sent_at: new Date().toISOString(), error: err }).eq("id", row.id);
  }));

  if (deadSubs.size) {
    await supabase.from("push_subscriptions").delete().in("id", [...deadSubs]);
  }

  return Response.json({ due: due?.length ?? 0, sent, dropped });
});
