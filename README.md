# Inkboard

A real-time collaborative whiteboard with AI cleanup. People sketch and add sticky notes together live, and Groq turns a messy board into clusters, a flowchart, or a project plan.

**Stack:** React + Vite + TypeScript, Yjs (CRDT) over WebSockets, Node + Express, Groq API.

## Run it

Requires Node 18 or newer.

```bash
npm install
cp .env.example server/.env     # optional: add GROQ_API_KEY
npm run dev
```

Open http://localhost:5173, enter a name, create a board, then open the share link in a second browser window.

Without an API key the AI buttons still work in **demo mode** (simple built-in rules). Add `GROQ_API_KEY` to `server/.env` to enable Groq. The key stays on the server.

## Using the board

| Action | How |
| --- | --- |
| Add a sticky note | Press N and click, or double-click empty canvas |
| Autocomplete | While typing, press Tab to accept the gray suggestion (words from your board, plus Groq phrase suggestions when a key is set) |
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
client/src/lib/serialize.ts  board -> compact JSON for Groq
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

- Vercel builds the client from the repository root using `vercel.json`. AI and `/api/health` are served by `api/[...route].js`, so set `GROQ_API_KEY` in the Vercel project environment variables (Production, and Preview if needed). Leave `VITE_API_URL` unset to call these same-domain routes. Never expose `GROQ_API_KEY` in a `VITE_` variable.
- The Node server must still run separately on a host that supports persistent WebSockets (for example, Render, Railway, or Fly.io); Vercel functions do not provide the persistent Yjs WebSocket connection used by the board. Set `VITE_WS_URL` to that server's secure WebSocket URL (`wss://...`) in Vercel and redeploy. Set `CLIENT_ORIGIN` to your Vercel site origin on the WebSocket server. `VITE_API_URL` can optionally point to this server instead if you prefer to serve AI from it. Set `DATA_DIR` on the server host if you want board persistence.
- For local development, the client proxies `/api` to port 4000 and the board connects to the WebSocket server on port 4000. If the server uses another port, update the Vite proxy or configure `VITE_API_URL` and `VITE_WS_URL` accordingly.
