# Buildora

Construction planning app: 3D house studio, cost calculator, projects, budget, quotations, CSV export, cloud backup and an AI assistant.

Stack: React + Vite, Three.js, Supabase, a FastAPI estimate endpoint (`api/estimate.py`) and a Node AI endpoint (`api/chat.js`), hosted on Vercel.

## Run

    npm ci
    npm run dev
    npm run lint && npm test && npm run build
    npm run test:e2e        # needs: npx playwright install chromium
    pip install -r requirements-dev.txt && python -m pytest

`npm run dev` does not serve `/api`; use `vercel dev` for the API routes.

## Setup that needs account access

1. **Database:** run all files in `supabase/migrations/`, in order, in the Supabase SQL editor. Review any other policies already on `public.workspaces`; permissive policies add to each other.
2. **Auth URLs:** in Supabase Authentication, set the Site URL to the public address and add `<address>/**` to redirect URLs.
3. **Google sign-in:** enable the Google provider in Supabase with your own OAuth client.
4. **AI:** set `AI_API_KEY` in Vercel (Production and Preview) with a free-tier Google AI Studio key, billing disabled. `AI_BASE_URL` and `AI_MODEL` are optional and default to Gemini's OpenAI-compatible endpoint and `gemini-3.5-flash-lite`. Without a key the app shows a labelled offline guide.
5. **Guests:** enable Anonymous sign-ins in Supabase Authentication.

AI limits are enforced in the database (the assistant refuses requests until the `ai_usage` migration is applied), with a per-instance guard as well.

## Data model

Projects, progress, expenses, budget, quotations and 3D designs are saved per user as one document in `public.workspaces` when the user chooses cloud backup. Profile names live in Supabase Auth user metadata. `public.ai_usage` records AI requests for rate limiting.
