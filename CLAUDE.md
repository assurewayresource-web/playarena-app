# PlayArena

Two apps in one repo. They share no code at runtime; keep each change inside one folder.

| Folder | What | Who |
|---|---|---|
| `mobile/` | Expo / React Native app (customer + admin) | colleague — don't change it unless asked |
| `website/` | Next.js website (customer + admin, by role) | us |
| `resources/` | Build brief, app screens PDF, web screens PDF | reference only |

Source of truth: `resources/PlayArena-project-overview.md`, `resources/PlayArena_App_Screens.pdf` and `resources/PlayArena_Web_Screens.pdf` (web page numbers used in code comments refer to this one).

## Run

```bash
cd mobile  && npm run dev    # Expo (see mobile/CLAUDE.md)
cd website && npm run dev    # http://localhost:3000
```

Website checks: `cd website && npx tsc --noEmit && npm run lint && npm test && npm run build`.

## Rules shared by both apps

Business logic in `website/src/lib` (pricing, availability, formatting, catalog) is copied from `mobile/src`. When a rule changes (§6 of the brief: 14-day window, 3 hours a day, 10-minute hold, GST 18%, cancellation tiers), change it in both and keep the tests passing in both.
