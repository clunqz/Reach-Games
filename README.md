# Reach Games

Next.js App Router + Supabase + Stripe. The browser storefront is shared with the static preview; that preview never accepts payment and keeps wishlists locally. All sample game names, prices, and artwork are placeholders.

## Deploy to Vercel
1. Import this repository in Vercel (framework: Next.js; Node 22). Copy .env.example values to Vercel environment variables (do not commit secrets).
2. Create a Supabase project, execute supabase/schema.sql in SQL Editor, configure email authentication and the site URL. Create an account, then grant admin by inserting its UUID into public.admins using the SQL editor. Upload executable builds to the private game-builds bucket. Add/edit games and news in the site admin dashboard. Use a direct HTTPS MP4 or WebM trailer and public HTTPS cover URL.
3. Set Stripe secret and webhook signing secret in Vercel. Configure Stripe webhook at https://YOUR_DOMAIN/api/webhook for checkout.session.completed and checkout.session.async_payment_succeeded. Use test mode first. Set SITE_URL to your Vercel domain and redeploy.
4. Run npm install, npm run dev locally, or npm run build for deployment. Default root rewrites to public/index.html; App Router handles /api/*.
5. Verify checkout, webhook fulfillment, unauthorized admin/download denial, email verification, mobile layout, and payment refunds/disputes before real sales. Refund and dispute entitlement revocation is not automated. Community links are placeholders; add verified official URLs before launch. Sessions are held in sessionStorage, so players may need to sign in again when expired; production hardening should use server-cookie authentication and rate limiting.

Static site preview has no server credentials. Vercel deployment and real payment processing require your accounts and configuration.

## GitHub upload
Extract the ZIP. Create an empty GitHub repository and upload the extracted contents together, including app, public and supabase. Keep package.json at the repository root. Commit and import that repository into Vercel. GitHub Pages alone cannot run the API. No credentials are needed to preview the catalog.

## Editing this layout
- public/reach.webp is the supplied design sheet. CSS background regions in studio.css and studio.js reuse its artwork, wordmark, icons and four sample game covers. Their printed titles and badges are part of the artwork. Use separate cover images for published listings. The first four published games replace the sample row. The first available trailer powers Watch Trailer.
- public/studio.js defines homepage sections, cart, and sample games. public/app.js handles routing, news and account screens. Replace placeholder community destinations and sample news before launch.
- The cart supports one checkout per game. Cloud saves and achievements are promotional only. The signup form stores addresses in public.subscribers after running the SQL. Connect a mailing service separately for campaigns and unsubscribe processing. Add abuse protection before accepting public submissions.
