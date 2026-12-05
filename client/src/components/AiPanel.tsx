import { useEffect, useRef, useState } from "react";
import type { BoardApi } from "../lib/board";
import { fetchHealth, runAi, type AiMode, type AiResponse } from "../lib/ai";
import { applyCluster, applyFlow, applyPlan } from "../lib/apply";
import { MIN_NOTES, serializeBoard } from "../lib/serialize";
import { Icon } from "./Icon";

interface Props {
  board: BoardApi;
  selection: string[];
  onApplied(ids: string[]): void;
}

const ACTIONS: { mode: AiMode; title: string; body: string }[] = [
  { mode: "cluster", title: "Group into clusters", body: "Moves your notes into labelled frames by theme." },
  { mode: "flowchart", title: "Make a flowchart", body: "Draws connected steps and decisions from your notes." },
  { mode: "plan", title: "Build a project plan", body: "Turns notes into phases with tasks as new stickies." },
];

export function AiPanel({ board, selection, onApplied }: Props) {
  const [health, setHealth] = useState<{ ok: boolean; aiConfigured: boolean } | null>(null);
  const [instructions, setInstructions] = useState("");
  const [busy, setBusy] = useState<AiMode | null>(null);
  const [preview, setPreview] = useState<{ response: AiResponse; data: ReturnType<typeof serializeBoard> } | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    let alive = true;
    fetchHealth().then((h) => alive && setHealth(h));
    return () => {
      alive = false;
      abort.current?.abort();
    };
  }, []);

  const scope = new Set(selection);
  const data = serializeBoard(board.items, scope);
  const usingSelection = selection.length > 0;
  const enough = data.nodes.length >= MIN_NOTES;

  const run = async (mode: AiMode) => {
    setMessage(null);
    setBusy(mode);
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    try {
      const res = await runAi(mode, data, instructions, ctrl.signal);
      setPreview({ response: res, data });
    } catch (err) {
      if ((err as Error).name !== "AbortError") setMessage({ kind: "error", text: (err as Error).message });
    } finally {
      setBusy(null);
    }
  };

  const applyPreview = () => {
    if (!preview) return;
    const { response: res, data: previewData } = preview;
    let ids: string[] = [];
    let summary = "";
    if (res.mode === "cluster") {
      const scopeItems = board.items.filter((i) => previewData.nodes.some((n) => n.id === i.id));
      ids = applyCluster(board, res.result, scopeItems);
      summary = `Grouped ${previewData.nodes.length} notes into ${res.result.clusters.length} clusters.`;
    } else if (res.mode === "flowchart") {
      ids = applyFlow(board, res.result);
      summary = `Drew a flowchart with ${res.result.nodes.length} steps.`;
    } else {
      ids = applyPlan(board, res.result);
      summary = `Built a plan with ${res.result.phases.length} phases.`;
    }
    onApplied(ids);
    setPreview(null);
    setMessage({ kind: "ok", text: `${summary} Press Ctrl+Z to undo.${res.source === "demo" ? " (Demo mode result.)" : ""}` });
  };

  return (
    <aside className="aipanel" aria-label="AI cleanup">
      <div className="aipanel-head">
        <Icon name="sparkle" size={20} />
        <h2>AI cleanup</h2>
      </div>

      <p className="aipanel-scope">
        {usingSelection
          ? `Using ${data.nodes.length} selected item${data.nodes.length === 1 ? "" : "s"} with text.`
          : `Using all ${data.nodes.length} item${data.nodes.length === 1 ? "" : "s"} with text on the board. Select some items to limit this.`}
      </p>

      <label className="field-label" htmlFor="ai-guidance">
        Guidance (optional)
      </label>
      <textarea
        id="ai-guidance"
        className="textarea"
        rows={3}
        maxLength={500}
        value={instructions}
        onChange={(e) => setInstructions(e.target.value)}
        placeholder="For example: group by team, or focus on launch risks"
      />

      <div className="ai-actions">
        {ACTIONS.map((a) => (
          <button key={a.mode} className="ai-action" disabled={!enough || busy !== null} onClick={() => run(a.mode)}>
            <strong>{busy === a.mode ? "Working…" : a.title}</strong>
            <span>{a.body}</span>
          </button>
        ))}
      </div>

      {preview && (
        <section className="ai-preview" aria-label="AI result preview">
          <strong>Preview before applying</strong>
          {preview.response.mode === "cluster" && preview.response.result.clusters.map((c) => (
            <p key={c.title}><b>{c.title}</b> · {c.itemIds.length} notes</p>
          ))}
          {preview.response.mode === "flowchart" && (
            <p>{preview.response.result.nodes.length} nodes · {preview.response.result.edges.length} connections</p>
          )}
          {preview.response.mode === "plan" && preview.response.result.phases.map((p) => (
            <p key={p.title}><b>{p.title}</b> · {p.tasks.length} tasks</p>
          ))}
          <div className="ai-preview-actions">
            <button className="btn btn-primary" onClick={applyPreview}>Apply to board</button>
            <button className="btn btn-secondary" onClick={() => setPreview(null)}>Discard</button>
          </div>
        </section>
      )}

      {!enough && <p className="note-muted">Add at least {MIN_NOTES} notes with text to use AI.</p>}
      {message && (
        <p className={message.kind === "ok" ? "msg msg-ok" : "msg msg-error"} role={message.kind === "error" ? "alert" : "status"}>
          {message.text}
        </p>
      )}

      <p className="aipanel-foot">
        {health === null
          ? "Checking server…"
          : !health.ok
            ? "Server not reachable. Start it with npm run dev."
            : health.aiConfigured
              ? "Connected to Groq."
              : "Demo mode: simple built-in rules are used. Add GROQ_API_KEY to the server environment to enable AI."}
      </p>
    </aside>
  );
}
