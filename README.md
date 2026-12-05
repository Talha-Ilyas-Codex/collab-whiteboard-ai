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

## Architecture and project phases

The board uses Yjs CRDT documents over `y-websocket`. A CRDT lets concurrent edits merge deterministically without a custom conflict-resolution protocol; Yjs awareness carries transient names, colors, cursors, and selections. The Node service hosts the long-lived WebSocket connection and persists each room's encoded document. The Vercel function hosts the AI HTTP endpoints; Groq credentials stay on the server.

The implementation covers the project phases: whiteboard tools and rooms; Yjs sync, awareness, undo/redo, and document persistence; server-side AI clustering, flowchart, plan, validation, throttling, fallback mode, and text completion; plus SVG/PNG/JSON export and responsive UI. `server/ai-api.test.js` exercises the Vercel AI route and demo behavior.

Run the project checks before committing:

```bash
npm run typecheck
npm test
npm run build
```

Use the requested phase branch/commit workflow for future work, for example `git checkout -b phase-N`, `git commit -m "feat: phase N - description"`, then push the branch and open a pull request. Never commit `.env` files or provider keys.

## Deploying

- Vercel builds the client from the repository root using `vercel.json`. AI and `/api/health` are served by `api/[...route].js`; set `GROQ_API_KEY` in Vercel's project environment variables (Production and Preview as needed). Leave `VITE_API_URL` unset to call these same-domain routes. Never expose `GROQ_API_KEY` in a `VITE_` variable.
- Deploy the WebSocket server separately. `render.yaml` provisions a Render service with a persistent data disk. Set `CLIENT_ORIGIN` to `https://collab-whiteboard-ai.vercel.app` and set the optional `GROQ_API_KEY` there only if serving AI from the Node server too. After Render gives you a service hostname, set Vercel's build-time `VITE_WS_URL` to `wss://<render-hostname>` and redeploy. Vercel functions do not host the persistent Yjs WebSocket connection.
- For local development, the client proxies `/api` to port 4000 and the board connects to the WebSocket server on port 4000. If the server uses another port, update the Vite proxy or configure `VITE_API_URL` and `VITE_WS_URL` accordingly.
