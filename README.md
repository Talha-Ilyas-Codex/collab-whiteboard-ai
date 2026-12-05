# Collab Whiteboard AI

A collaborative whiteboard with AI-assisted board organization.

> **Current Status (Phase 1 Completed):** The current implementation is a **single-user, local-only** browser whiteboard with in-memory state. Real-time multi-user collaboration, WebSocket syncing, persistence, and AI synthesis features are **planned for future phases** and are not implemented yet (`server/` is currently a placeholder).

## Vision

Long-term, Collab Whiteboard AI is designed to let multiple users sketch and brainstorm with sticky notes together in real time, then use AI to transform messy boards into organized clusters, flowcharts, and actionable project plans.

## Implemented Features (Phase 1)

- **Freehand Drawing:** Pen tool powered by `perfect-freehand` (`getStroke`) rendering variable-width SVG strokes with pointer capture across mouse, touch, and pen input, 7 color swatches, and 3 brush sizes (`S`, `M`, `L`).
- **Eraser:** Click individual strokes or hold and drag across multiple strokes to delete them, using zoom-scaled hit-testing tolerance so erasing feels consistent at any zoom level.
- **Sticky Notes:** Click empty canvas with the Sticky tool to create a note that enters inline edit mode immediately, drag to move at any zoom level, double-click to edit (`Escape` or blur saves), recolor via a 6-color pastel popover (`Butter`, `Mint`, `Sky`, `Lavender`, `Peach`, `Rose`), and delete via the note popover button or `Delete` / `Backspace` when selected.
- **Canvas Pan & Zoom:** Subtle dot-grid canvas synchronized with the viewport transform; pan via the Hand tool, holding `Space` + drag, or middle-mouse drag; zoom toward the cursor with mouse wheel or trackpad (clamped between `10%` and `400%`); view current zoom percentage and reset with **Reset view**.
- **Clear Board with Confirmation:** Two-step **Clear board** action in the floating toolbar (**Confirm** / **Cancel**) to avoid accidental wipes.
- **Keyboard Shortcuts:**
  - `V` — Select tool
  - `H` — Hand (pan) tool
  - `P` — Pen tool
  - `N` — Sticky Note tool
  - `E` — Eraser tool
  - Hold `Space` + drag — Temporary pan
  - `Delete` / `Backspace` — Delete selected sticky note (shortcuts are disabled while editing note text)
- **No Persistence:** All strokes and sticky notes live strictly in memory (`useBoardStore`) with no `localStorage`, `IndexedDB`, or backend storage—refreshing the page resets the board to empty.

## Tech Stack

### Implemented Now (Phase 1)

- **Monorepo:** npm workspaces (`client` and `server`)
- **Frontend (`client/`):** React 19, TypeScript (strict mode), Vite, Zustand, `perfect-freehand`, plain CSS, SVG (`StrokeLayer`) + HTML (`StickyNote`)
- **Backend Placeholder (`server/`):** Node.js & TypeScript placeholder (`server/src/index.ts` logs `"server placeholder - Phase 2"`)

### Planned (Phases 2–7)

- **Real-Time Sync & Presence:** Yjs CRDTs, WebSockets
- **Persistence:** Shared room URLs and board snapshots
- **AI Board Cleanup & Synthesis:** Claude API

## Project Structure

```text
collab-whiteboard-ai/
├── .gitignore
├── package.json
├── package-lock.json
├── README.md
├── client/
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   └── src/
│       ├── App.tsx
│       ├── index.css
│       ├── main.tsx
│       ├── components/
│       │   ├── Canvas.tsx
│       │   ├── StickyNote.tsx
│       │   ├── StrokeLayer.tsx
│       │   └── Toolbar.tsx
│       ├── hooks/
│       │   └── useViewport.ts
│       ├── store/
│       │   └── useBoardStore.ts
│       ├── types/
│       │   └── board.ts
│       └── utils/
│           ├── geometry.ts
│           └── id.ts
└── server/
    ├── package.json
    ├── tsconfig.json
    └── src/
        └── index.ts
```

## Getting Started

### Prerequisites

- Node.js 20+ and npm

### Installation & Development

The root `dev` script starts only the `client` workspace (Vite dev server), while `build` typechecks and builds both `client` and `server`.

**macOS / Linux / Command Prompt / Git Bash:**

```bash
npm install
npm run dev
```

To build all workspaces:

```bash
npm run build
```

**Windows PowerShell:**

If PowerShell blocks `npm.ps1` due to script execution policy (`PSSecurityException`), use `npm.cmd` instead:

```powershell
npm.cmd install
npm.cmd run dev
```

To build all workspaces in PowerShell:

```powershell
npm.cmd run build
```

Once the dev server starts, open `http://localhost:5173/` in your browser.

## Roadmap

- [x] **Phase 1:** Single-user, local-only canvas (pan/zoom, freehand drawing, eraser, sticky notes) *(Completed)*
- [ ] **Phase 2:** Real-time collaboration server with WebSockets & Yjs CRDT state sync *(Planned)*
- [ ] **Phase 3:** Live multi-user presence (remote cursors, user badges, active selections) *(Planned)*
- [ ] **Phase 4:** Room persistence, snapshots, and shareable board links *(Planned)*
- [ ] **Phase 5:** AI board cleanup & semantic clustering of sticky notes and sketches *(Planned)*
- [ ] **Phase 6:** AI flowchart and structured diagram conversion *(Planned)*
- [ ] **Phase 7:** AI project plan generation and structured export *(Planned)*
