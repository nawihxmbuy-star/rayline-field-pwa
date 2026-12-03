# Rayline Field PWA (`rayline-field-pwa`)

Mobile-first, sunlight-readable Progressive Web App (PWA) for field installation and O&M service technicians, sharing the same Supabase backend (`Database`, `Auth`, `Storage`) with `solarcalc-thailand`.

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.local.example` to `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from your `solarcalc-thailand` Supabase project.
3. Ensure Phase 1 database setup is applied in Supabase:
   - Tables: `profiles`, `work_orders`, `work_order_logs` (with `role = 'technician'` RLS policies; keep existing EPC cost/margin tables `service_role`-only).
   - Storage bucket: `job-photos` (authenticated upload/read policies scoped by `work_orders`).
4. Run locally:
   ```bash
   npm run dev
   ```
5. Deploy to Vercel as a separate project linked to this repo, with the same two `NEXT_PUBLIC_SUPABASE_*` environment variables.

## Notes on PWA & Next.js 16

- Uses native Next.js App Router `src/app/manifest.ts` + `public/sw.js` (registered via `src/components/pwa-register.tsx`) so it works cleanly with Next.js 16 Turbopack without legacy `next-pwa` conflicts.
- Technician login accepts short employee codes (e.g. `tech01`) and appends `@rayline.local` automatically before calling `supabase.auth.signInWithPassword()`.
