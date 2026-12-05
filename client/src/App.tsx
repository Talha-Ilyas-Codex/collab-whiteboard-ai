import { Canvas } from "./components/Canvas";
import { Toolbar } from "./components/Toolbar";
import { useBoardStore } from "./store/useBoardStore";

export function App() {
  const zoom = useBoardStore((state) => state.viewport.zoom);
  const resetView = useBoardStore((state) => state.resetView);
  const zoomPercent = Math.round(zoom * 100);

  return (
    <main className="app-shell">
      <Toolbar />
      <Canvas />
      <div
        className="zoom-hud"
        aria-label="Viewport zoom controls"
        onPointerDown={(event) => event.stopPropagation()}
      >
        <span className="zoom-label">{zoomPercent}%</span>
        <button
          type="button"
          className="reset-view-btn"
          onMouseDown={(event) => event.preventDefault()}
          onClick={resetView}
        >
          Reset view
        </button>
      </div>
    </main>
  );
}

export default App;
