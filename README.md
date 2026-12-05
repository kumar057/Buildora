# Buildora
Home design and construction management platform.

## Stack
HTML, CSS, JavaScript, Three.js, Node.js serverless API, Supabase Auth and PostgreSQL.

## Deployment
Import this repository into Vercel. Configure the variables in `.env.example` in Vercel settings, not in committed files. Apply `supabase/migrations/001_workspace.sql` to a new Supabase project if provisioning a replacement; the existing project already has the schema. Update the frontend Supabase URL and publishable key and API auth URL if changing projects. Configure Google OAuth credentials and allowed redirect URLs in Supabase. Set the AI provider usage limits before enabling the chatbot. Guest data stays in browser storage; signed-in users can manually back up and restore. Google and AI require configuration and live testing. Architectural models and estimates are conceptual, not engineering plans.
