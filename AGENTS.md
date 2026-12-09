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
- `src/store/finance.tsx` is the only place that reads or writes browser storage: swapping its load/save for API calls is the backend integration point. Read storage in effects only (SSR).
- Report sheets are built as plain rows in `src/lib/finance/report.ts`; the Reports page only converts them to Excel, so a server (e.g. OpenPyXL) can reuse the same shape.
- The app shell (sidebar, top bar) wraps `<Outlet />` in `__root.tsx` and steps aside for `/onboarding`; do not add a second layout route.
- Shared presentational pieces (Panel, StatCard, Meter, Pill, charts, dialogs) live in `src/components/finora/`; colours come from tokens in `src/styles.css` only.
- Insights, alerts and investment suggestions are rule-based: label them as such and never present them as AI-generated or as advice.
- The Ask Finora page (`src/routes/assistant.tsx`) is the only AI-generated content: it posts a summary built by `src/lib/finance/assistant.ts` to `src/routes/api/assistant.ts`, which streams the model's answer via `src/lib/assistant.server.ts` (`@lovable.dev/ai-gateway`, newline-delimited JSON frames). Keep model calls server-side, label answers AI-generated, and add any new figure the model should see to that summary and its zod schema, not to the prompt by hand.
- The assistant conversation is saved by `src/store/finance.tsx` under its own key, outside `FinanceState` and backups: chat text is not financial data and must not block restoring a backup.
- `src/components/ai-elements/` are installed AI Elements sources: compose the chat from them rather than hand-building transcript or composer pieces.
- Backup files are built and validated in `src/lib/finance/backup.ts` (zod schema of the whole saved state): when a field is added to the saved state, add it there and bump `BACKUP_VERSION` if old files can no longer load.
- Sign-up, sign-in and password rules are zod schemas in `src/lib/auth/validation.ts` (tested in `src/test/auth-validation.test.ts`): forms and any server check import them rather than restating the rules.
