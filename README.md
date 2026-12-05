# Inkboard

A real-time collaborative whiteboard with AI cleanup. People sketch and add sticky notes together live, and Claude turns a messy board into clusters, a flowchart, or a project plan.

**Stack:** React + Vite + TypeScript, Yjs (CRDT) over WebSockets, Node + Express, Claude API.

## Run it

Requires Node 18 or newer.

```bash
npm install
cp .env.example server/.env     # optional: add ANTHROPIC_API_KEY
npm run dev
```

Open http://localhost:5173, enter a name, create a board, then open the share link in a second browser window.

Without an API key the AI buttons still work in **demo mode** (simple built-in rules). Add `ANTHROPIC_API_KEY` to `server/.env` to use Claude. The key stays on the server.

## Using the board

| Action | How |
| --- | --- |
| Add a sticky note | Press N and click, or double-click empty canvas |
| Autocomplete | While typing, press Tab to accept the gray suggestion (words from your board, plus Claude phrase suggestions when a key is set) |
| Draw / shapes / arrows | P, R, O, A. Arrows snap to shapes and follow them when moved |
| Pan / zoom | Space + drag or H tool; Ctrl/Cmd + scroll to zoom; trackpad scroll pans |
| Select | V, click, shift-click, or drag a box. Ctrl+A selects all |
| Move a frame | Drag its title; notes inside move with it |
| Undo / redo | Ctrl+Z / Ctrl+Shift+Z (only your own changes) |
| Duplicate / delete | Ctrl+D / Delete |
| AI cleanup | Right panel. Select items first to limit what is sent |

## Project layout

```
client/src/lib/board.ts      Yjs document, presence, undo manager
client/src/lib/serialize.ts  board -> compact JSON for Claude
client/src/lib/apply.ts      turns AI results into frames, shapes, arrows
client/src/components/       Canvas, toolbar, top bar, text editor, AI panel
server/index.js              Express + Yjs WebSocket server + file persistence
server/ai.js                 /api/ai and /api/ai/complete (validation, prompts, rate limits)
server/demo.js               no-API-key fallback
```

Boards are saved on the server in `server/data/` (one file per room).

## Build phases and git workflow

One-time setup:

```bash
git init
git branch -M main
git remote add origin https://github.com/<you>/<repo>.git
```

After each phase:

```bash
git add .
git commit -m "Phase N: <name>"
git tag phase-N
git push origin main --tags
```

| Phase | Name | Main files |
| --- | --- | --- |
| 1 | Foundation and light UI shell | root `package.json`, `client/index.html`, `styles/`, `pages/Landing.tsx`, `lib/router.ts`, `lib/rooms.ts`, `lib/user.ts`, `components/TopBar.tsx`, `Toolbar.tsx`, `server/index.js` (health) |
| 2 | Local whiteboard engine | `lib/types.ts`, `lib/items.ts`, `lib/geometry.ts`, `components/Canvas.tsx`, `TextEditor.tsx`, `ContextBar.tsx` |
| 3 | Real-time collaboration | `lib/board.ts`, Yjs WebSocket part of `server/index.js`, peer cursors in `Canvas.tsx` |
| 4 | Secure AI backend and serializer | `server/ai.js`, `lib/serialize.ts`, `lib/ai.ts` |
| 5 | AI clustering and apply flow | `components/AiPanel.tsx`, `lib/apply.ts` (`applyCluster`) |
| 6 | Flowchart, plan, autocomplete | `applyFlow`, `applyPlan`, `server/demo.js`, `/api/ai/complete`, Tab autocomplete in `TextEditor.tsx` |
| 7 | Persistence, export, polish | persistence in `server/index.js`, `lib/export.ts`, README |

## Deploying

- Build the client with `npm run build` (output in `client/dist`) and host it on any static host. Set `VITE_API_URL` and `VITE_WS_URL` at build time to your server's URL (`https://...` and `wss://...`).
- Run the server (`npm start -w server`) on a host that supports WebSockets and a persistent disk (Render, Railway, Fly.io). Set `CLIENT_ORIGIN` to your client URL, `ANTHROPIC_API_KEY`, and optionally `DATA_DIR`.
