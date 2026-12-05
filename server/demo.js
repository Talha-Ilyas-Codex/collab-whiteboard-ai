// Offline "demo mode": simple heuristics used when no ANTHROPIC_API_KEY is set,
// so the whole app still works end to end without an API key.

const STOP = new Set(
  "the and for with that this from have will your our are was were been into about more than then them they what when where which while should could would there their need needs make makes add adds use uses using also just like very much some any can not but you its".split(" ")
);

function words(text) {
  return (text.toLowerCase().match(/[a-z][a-z'-]{3,}/g) || []).filter((w) => !STOP.has(w));
}

function titleCase(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function demoCluster(board) {
  const notes = board.nodes.filter((n) => n.text.trim());
  const clusters = [];
  for (const n of notes) {
    const ws = new Set(words(n.text));
    let best = null;
    let bestScore = 0;
    for (const c of clusters) {
      let score = 0;
      for (const w of ws) if (c.vocab.has(w)) score++;
      if (score > bestScore) {
        best = c;
        bestScore = score;
      }
    }
    if (best) {
      best.items.push(n);
      for (const w of ws) best.vocab.set(w, (best.vocab.get(w) || 0) + 1);
    } else {
      clusters.push({ items: [n], vocab: new Map([...ws].map((w) => [w, 1])) });
    }
  }

  let groups;
  if (clusters.length > 6 || clusters.length === notes.length) {
    // Keywords did not help: group by position on the board instead.
    const sorted = [...notes].sort((a, b) => a.x - b.x || a.y - b.y);
    const k = Math.min(4, Math.max(2, Math.ceil(sorted.length / 4)));
    const size = Math.ceil(sorted.length / k);
    groups = [];
    for (let i = 0; i < sorted.length; i += size) {
      groups.push({ title: `Group ${groups.length + 1}`, items: sorted.slice(i, i + size) });
    }
  } else {
    groups = clusters.map((c) => {
      const top = [...c.vocab.entries()].sort((a, b) => b[1] - a[1])[0];
      return { title: top ? titleCase(top[0]) : "Ideas", items: c.items };
    });
  }
  return {
    clusters: groups.map((g) => ({ title: g.title, itemIds: g.items.map((n) => n.id) })),
  };
}

function orderByPosition(board) {
  return [...board.nodes]
    .filter((n) => n.text.trim())
    .sort((a, b) => Math.round(a.y / 120) - Math.round(b.y / 120) || a.x - b.x);
}

export function demoFlowchart(board) {
  const ordered = orderByPosition(board).slice(0, 14);
  const nodes = [{ id: "start", label: "Start", kind: "start" }];
  const edges = [];
  let prev = "start";
  ordered.forEach((n, i) => {
    const id = `n${i}`;
    const isQuestion = n.text.trim().endsWith("?");
    nodes.push({ id, label: n.text.trim().slice(0, 70), kind: isQuestion ? "decision" : "step" });
    edges.push({ from: prev, to: id });
    prev = id;
  });
  nodes.push({ id: "end", label: "Done", kind: "end" });
  edges.push({ from: prev, to: "end" });
  return { nodes, edges };
}

export function demoPlan(board) {
  const ordered = orderByPosition(board);
  const names = ["Now", "Next", "Later"];
  const size = Math.max(1, Math.ceil(ordered.length / 3));
  const phases = [];
  for (let i = 0; i < 3; i++) {
    const chunk = ordered.slice(i * size, (i + 1) * size);
    if (chunk.length) {
      phases.push({
        title: names[i],
        tasks: chunk.map((n) => ({ title: n.text.trim().slice(0, 90) })),
      });
    }
  }
  return { phases };
}

export function demoComplete() {
  return "";
}
