<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules
- Layers: `src/domain` (models, repository contracts, pure rules), `src/infrastructure` (mock seed + in-memory repository), `src/features` (screen components), `src/shared` (theme, UI, formatting), pages in `src/routes`. Why: mock repositories must be swappable for a future API without touching screens.
- The analytical dashboard and history read ONLY original occurrences (`computeDashboard` takes no resolutions/verifications). Why: resolutions must never change historical indicators; guarded by `src/domain/rules/rules.test.ts`.
- UI uses Mantine + Lucide + Recharts; no Tailwind classes in new code. Routing stays on TanStack Router (platform-fixed) instead of React Router.
- Role checks in the UI (`RoleGate`) are cosmetic; production authorization must be enforced by the backend.
