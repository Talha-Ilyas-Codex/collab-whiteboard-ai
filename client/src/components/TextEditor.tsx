import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Item, View } from "../lib/types";

interface Props {
  item: Item;
  view: View;
  vocab: string[];
  /** Asks the server for a phrase completion; resolves "" when none is available. */
  suggest(text: string, signal: AbortSignal): Promise<string>;
  onCommit(text: string): void;
}

function fontSize(item: Item) {
  return item.type === "text" ? 20 : item.type === "frame" ? 20 : 16;
}

/** Local word completion from words already on the board. Returns the part to append. */
export function completeWord(text: string, vocab: string[]): string {
  const m = /[A-Za-z][A-Za-z'-]*$/.exec(text);
  if (!m || m[0].length < 2) return "";
  const partial = m[0].toLowerCase();
  const hit = vocab.find((w) => w.length > partial.length && w.startsWith(partial));
  return hit ? hit.slice(partial.length) : "";
}

export function TextEditor({ item, view, vocab, suggest, onCommit }: Props) {
  const [text, setText] = useState(item.text ?? "");
  const [aiGhost, setAiGhost] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  const done = useRef(false);

  useLayoutEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);

  const wordGhost = completeWord(text, vocab);
  const joiner = /\s$/.test(text) || !text ? "" : " ";
  const ghost = wordGhost || (aiGhost ? joiner + aiGhost : "");

  // Debounced phrase suggestion, only when there is no word completion to offer.
  useEffect(() => {
    setAiGhost("");
    if (item.type === "frame" || wordGhost || text.trim().length < 8) return;
    const ctrl = new AbortController();
    const t = window.setTimeout(async () => {
      const s = await suggest(text, ctrl.signal);
      if (!ctrl.signal.aborted && s) setAiGhost(s);
    }, 700);
    return () => {
      window.clearTimeout(t);
      ctrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  const commit = () => {
    if (done.current) return;
    done.current = true;
    onCommit(text);
  };

  const fs = fontSize(item) * view.scale;
  const centered = item.type === "rect" || item.type === "ellipse" || item.type === "diamond";
  const style: React.CSSProperties = {
    left: item.x * view.scale + view.x,
    top: item.y * view.scale + view.y,
    width: item.w * view.scale,
    height: item.h * view.scale,
    fontSize: fs,
    textAlign: centered ? "center" : "left",
    fontWeight: item.type === "frame" ? 700 : 500,
    paddingTop: item.type === "frame" ? 14 * view.scale : centered ? Math.max(0, (item.h * view.scale - fs * 1.35) / 2) : 14 * view.scale,
    paddingLeft: (item.type === "frame" ? 20 : 14) * view.scale,
    paddingRight: 14 * view.scale,
  };

  return (
    <div className={`editor editor-${item.type}`} style={style}>
      <div className="editor-mirror" aria-hidden="true">
        <span>{text}</span>
        <span className="editor-ghost">{ghost}</span>
      </div>
      <textarea
        ref={ref}
        className="editor-field"
        value={text}
        spellCheck
        aria-label="Edit text"
        placeholder={item.type === "sticky" ? "Type an idea" : ""}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Tab" && ghost) {
            e.preventDefault();
            setText(text + ghost);
          } else if (e.key === "Escape" || (e.key === "Enter" && (e.metaKey || e.ctrlKey))) {
            e.preventDefault();
            commit();
          }
        }}
      />
      {ghost && <span className="editor-hint">Tab to accept</span>}
    </div>
  );
}
