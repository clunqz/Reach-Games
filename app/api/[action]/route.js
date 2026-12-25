import { createClient } from "@supabase/supabase-js";
import Stripe from "stripe";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const response = (data, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  service = process.env.SUPABASE_SERVICE_ROLE_KEY;
const ready = !!(url && key && service);
const checkoutReady = !!(
  ready &&
  process.env.STRIPE_SECRET_KEY &&
  process.env.STRIPE_WEBHOOK_SECRET &&
  process.env.SITE_URL
);
const adminClient = () =>
  createClient(url, service, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
const authClient = () =>
  createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
const publicFields =
  "slug,title,genre,status,price_cents,cover,description,trailer_url,requirements,demo";
const check = (result) => {
  if (result.error) throw new Error(result.error.message);
  return result.data;
};
const errors = (e) => {
  console.error(e);
  return response(
    {
      error:
        "Unable to complete the request. Check configuration or try again.",
    },
    500,
  );
};
async function userOf(req) {
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return null;
  const { data, error } = await authClient().auth.getUser(token);
  return error ? null : data.user;
}
async function isAdmin(db, user) {
  return !!check(
    await db
      .from("admins")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle(),
  );
}
export async function GET(req, { params }) {
  const { action } = await params;
  try {
    if (action === "catalog") {
      if (!ready)
        return response({
          config: { configured: false, checkout: false },
          games: [],
          news: [],
        });
      const db = adminClient();
      return response({
        config: { configured: true, checkout: checkoutReady },
        games: check(
          await db
            .from("games")
            .select(publicFields)
            .eq("published", true)
            .order("created_at"),
        ),
        news: check(
          await db
            .from("news")
            .select("title,body,date")
            .order("date", { ascending: false }),
        ),
      });
    }
    if (!ready)
      return response({ error: "Supabase configuration required." }, 503);
    const user = await userOf(req);
    if (!user) return response({ error: "Please sign in." }, 401);
    const db = adminClient();
    if (action === "wishlist")
      return response({
        slugs: check(
          await db.from("wishlists").select("slug").eq("user_id", user.id),
        ).map((x) => x.slug),
      });
    if (action === "library") {
      let ent = check(
        await db
          .from("entitlements")
          .select("slug,games(title)")
          .eq("user_id", user.id),
      );
      return response({
        games: ent.map((x) => ({ slug: x.slug, title: x.games.title })),
      });
    }
    if (action === "admin") {
      if (!(await isAdmin(db, user)))
        return response({ error: "Administrator role required." }, 403);
      let { count, error } = await db
        .from("orders")
        .select("*", { count: "exact", head: true });
      if (error) throw error;
      return response({
        games: check(await db.from("games").select("*").order("created_at")),
        orders: count,
      });
    }
    return response({ error: "Not found" }, 404);
  } catch (e) {
    return errors(e);
  }
}
export async function POST(req, { params }) {
  const { action } = await params;
  try {
    if (action === "webhook") {
      if (!checkoutReady)
        return response({ error: "Stripe configuration required" }, 503);
      let stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
      let event;
      try {
        event = stripe.webhooks.constructEvent(
          await req.text(),
          req.headers.get("stripe-signature"),
          process.env.STRIPE_WEBHOOK_SECRET,
        );
      } catch {
        return response({ error: "Invalid signature" }, 400);
      }
      if (
        [
          "checkout.session.completed",
          "checkout.session.async_payment_succeeded",
        ].includes(event.type)
      ) {
        let s = event.data.object;
        if (
          s.payment_status === "paid" &&
          s.metadata?.user_id &&
          s.metadata?.slug
        ) {
          check(
            await adminClient().rpc("fulfill_purchase", {
              p_session: s.id,
              p_user: s.metadata.user_id,
              p_slug: s.metadata.slug,
              p_amount: s.amount_total,
              p_currency: s.currency,
            }),
          );
        }
      }
      return response({ received: true });
    }
    if (!ready)
      return response({ error: "Supabase configuration required." }, 503);
    const data = await req.json();
    if (action === "subscribe") {
      const email = String(data.email || "")
        .trim()
        .toLowerCase();
      if (email.length > 254 || !/^\S+@\S+\.\S+$/.test(email))
        return response({ error: "Enter a valid email address." }, 400);
      check(
        await adminClient()
          .from("subscribers")
          .upsert({ email }, { onConflict: "email", ignoreDuplicates: true }),
      );
      return response({ ok: true });
    }
    if (action === "auth") {
      const c = authClient();
      let r = data.signup
        ? await c.auth.signUp({ email: data.email, password: data.password })
        : await c.auth.signInWithPassword({
            email: data.email,
            password: data.password,
          });
      if (r.error) return response({ error: r.error.message }, 400);
      return response({
        session: r.data.session,
        message: "Check your email to verify your account.",
      });
    }
    const user = await userOf(req);
    if (!user) return response({ error: "Please sign in." }, 401);
    const db = adminClient();
    if (action === "wishlist") {
      if (data.saved) {
        const game = check(
          await db
            .from("games")
            .select("slug")
            .eq("slug", data.slug)
            .eq("published", true)
            .maybeSingle(),
        );
        if (!game) return response({ error: "Game not found" }, 404);
        check(
          await db
            .from("wishlists")
            .upsert({ user_id: user.id, slug: data.slug }),
        );
      } else
        check(
          await db
            .from("wishlists")
            .delete()
            .eq("user_id", user.id)
            .eq("slug", data.slug),
        );
      return response({ ok: true });
    }
    if (action === "checkout") {
      if (!checkoutReady)
        return response({ error: "Stripe checkout is not configured." }, 503);
      const g = check(
        await db
          .from("games")
          .select("*")
          .eq("slug", data.slug)
          .eq("published", true)
          .eq("status", "Available")
          .eq("demo", false)
          .maybeSingle(),
      );
      if (!g || !g.download_path || g.price_cents < 50)
        return response({ error: "Game is not available for purchase." }, 400);
      const existing = check(
        await db
          .from("entitlements")
          .select("slug")
          .eq("user_id", user.id)
          .eq("slug", g.slug)
          .maybeSingle(),
      );
      if (existing)
        return response({ error: "You already own this game." }, 409);
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
      const base = process.env.SITE_URL.replace(/\/$/, "");
      const s = await stripe.checkout.sessions.create({
        mode: "payment",
        customer_email: user.email,
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: "usd",
              unit_amount: g.price_cents,
              product_data: { name: g.title },
            },
          },
        ],
        metadata: { user_id: user.id, slug: g.slug },
        success_url: base + "/#account",
        cancel_url: base + "/#game/" + g.slug,
      });
      return response({ url: s.url });
    }
    if (action === "download") {
      const own = check(
        await db
          .from("entitlements")
          .select("slug")
          .eq("slug", data.slug)
          .eq("user_id", user.id)
          .maybeSingle(),
      );
      if (!own) return response({ error: "Purchase required." }, 403);
      const g = check(
        await db
          .from("games")
          .select("download_path")
          .eq("slug", data.slug)
          .single(),
      );
      if (!g.download_path)
        return response({ error: "Download not uploaded." }, 404);
      const signed = check(
        await db.storage
          .from("game-builds")
          .createSignedUrl(g.download_path, 120, { download: true }),
      );
      return response({ url: signed.signedUrl });
    }
    if (action === "admin") {
      if (!(await isAdmin(db, user)))
        return response({ error: "Administrator role required." }, 403);
      if (data.type === "game") {
        if (
          !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.slug) ||
          !data.title ||
          !data.genre ||
          !data.description ||
          !["Available", "Coming soon"].includes(data.status) ||
          !Number.isSafeInteger(Number(data.price_cents)) ||
          Number(data.price_cents) < 0
        )
          return response({ error: "Invalid game data." }, 400);
        const row = {};
        for (const k of [
          "slug",
          "title",
          "genre",
          "status",
          "cover",
          "description",
          "trailer_url",
          "requirements",
          "download_path",
        ])
          row[k] = String(data[k] || "");
        row.price_cents = Number(data.price_cents);
        row.demo = false;
        row.published = true;
        if (
          row.status === "Available" &&
          (!row.download_path || row.price_cents < 50)
        )
          return response(
            {
              error:
                "Available releases require a private game build and a price of at least $0.50.",
            },
            400,
          );
        check(await db.from("games").upsert(row));
      } else if (data.type === "news" && data.title && data.body) {
        check(
          await db
            .from("news")
            .insert({ title: String(data.title), body: String(data.body) }),
        );
      } else return response({ error: "Invalid update." }, 400);
      return response({ ok: true });
    }
    return response({ error: "Not found" }, 404);
  } catch (e) {
    return errors(e);
  }
}
