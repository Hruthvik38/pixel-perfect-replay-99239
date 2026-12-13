<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules (Finora AI)

- Built on TanStack Start with TanStack Router (file routes in `src/routes`), not React Router: the platform stack is fixed.
- All financial maths lives in pure functions under `src/lib/finance/` (no browser APIs) and is covered by `src/test/finance.test.ts`: a future FastAPI backend can mirror them, and pages must not re-implement formulas.
- `src/store/finance.tsx` is the only place that loads or saves a person's finances: one private `finance_data` row per signed-in user (state as JSON, debounced upsert), so pages never query it themselves. It must never save after a failed load (that would overwrite the account). Browser storage holds only the theme, the per-user chat and the pre-accounts copy offered for import.
- Report sheets are built as plain rows in `src/lib/finance/report.ts`; the Reports page only converts them to Excel, so a server (e.g. OpenPyXL) can reuse the same shape.
- Every finance page lives under `src/routes/_authenticated/` (client-only gate in `route.tsx`: signed in and email verified, else `/auth`), which also mounts `FinanceProvider` and the app shell; the shell steps aside for `/onboarding`. Public pages (`/auth`, `/forgot-password`, `/reset-password`) are top-level and share `src/components/auth/AuthLayout.tsx`. Home is `/dashboard`; `/` only redirects.
- Shared presentational pieces (Panel, StatCard, Meter, Pill, charts, dialogs) live in `src/components/finora/`; colours come from tokens in `src/styles.css` only.
- Insights, alerts and investment suggestions are rule-based: label them as such and never present them as AI-generated or as advice.
- AI-generated content exists in two places only, both labelled AI-generated and educational: the Ask Finora page and the Investment Advisor's "Explain my plan" panel. The Ask Finora page (`src/routes/_authenticated/assistant.tsx`) posts a summary built by `src/lib/finance/assistant.ts` to `src/routes/api/assistant.ts`, which requires a signed-in bearer token (`src/lib/auth/verify.server.ts`) and streams the model's answer via `src/lib/assistant.server.ts` (`@lovable.dev/ai-gateway`, newline-delimited JSON frames). Keep model calls server-side, label answers AI-generated, and add any new figure the model should see to that summary and its zod schema, not to the prompt by hand.
- The assistant conversation is saved by `src/store/finance.tsx` in browser storage under a per-user key, outside `FinanceState` and backups: chat text is not financial data and must not block restoring a backup.
- `src/components/ai-elements/` are installed AI Elements sources: compose the chat from them rather than hand-building transcript or composer pieces.
- Backup files are built and validated in `src/lib/finance/backup.ts` (zod schema of the whole saved state): when a field is added to the saved state, add it there and bump `BACKUP_VERSION` if old files can no longer load.
- The Transaction Journal page lists rows built by `src/lib/finance/journal.ts` (expenses, income sources and transfers merged): keep merging, filtering and totals there. Transfers live in `FinanceState.transfers` and must stay out of every income, expense and savings figure, because they only move money between a person's own accounts.
- Sign-up, sign-in and password rules are zod schemas in `src/lib/auth/validation.ts` (tested in `src/test/auth-validation.test.ts`): forms and any server check import them rather than restating the rules.
- Auth is Supabase Auth on the user's own Supabase project (never Lovable Cloud). The single `onAuthStateChange` listener is in `__root.tsx`; profile data comes from `profileQueryOptions` / `useAccount()`; auth error wording lives in `src/lib/auth/errors.ts`. No other auth listeners or per-page guards.
- Username availability is answered by the `checkUsername` server function with the admin client (yes/no only): keep the database free of functions callable without sign-in.
- `public.profiles` rows are created by the `on_auth_user_created` trigger from sign-up metadata; users may update only `full_name` and `username`. New per-user tables reference `public.profiles(id)` and get own-row policies for `authenticated` only.
- The advisor's "My plan" tab (`src/components/finora/AdvisorPlan.tsx`) shows figures from pure rules in `src/lib/finance/advisor.ts` (monthly split, goal time frames, monthly amounts, kinds of investment). Its AI panel posts that plan to `src/routes/api/advisor.ts` and only explains it: the model must never produce the amounts or name products, so new figures go into the rules and the summary schema there.
- Model calls for every AI feature go through the shared streamer in `src/lib/assistant.server.ts`; pages other than Ask Finora read the stream with `src/lib/answer-stream.ts`, so the frame format and bearer-token handling stay in one place.
