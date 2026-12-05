import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";
import type { ConnStatus, Item, Peer, Point } from "./types";
import { sortItems } from "./items";
import type { User } from "./user";

const LOCAL = "local";

export const WS_URL: string =
  import.meta.env.VITE_WS_URL ?? `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.hostname}:4000`;

export interface BoardApi {
  items: Item[];
  peers: Peer[];
  status: ConnStatus;
  synced: boolean;
  name: string;
  canUndo: boolean;
  canRedo: boolean;
  add(items: Item | Item[]): void;
  patch(id: string, p: Partial<Item>): void;
  patchMany(p: Record<string, Partial<Item>>): void;
  remove(ids: string[]): void;
  bringToFront(ids: string[]): void;
  sendToBack(ids: string[]): void;
  /** Runs several edits as one undo step. */
  transact(fn: () => void): void;
  stopCapturing(): void;
  undo(): void;
  redo(): void;
  setName(name: string): void;
  setCursor(p: Point | null): void;
  setSelection(ids: string[]): void;
}

interface Live {
  doc: Y.Doc;
  provider: WebsocketProvider;
  items: Y.Map<Item>;
  meta: Y.Map<string>;
  undo: Y.UndoManager;
}

export function useBoard(room: string, user: User): BoardApi {
  const live = useRef<Live | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [peers, setPeers] = useState<Peer[]>([]);
  const [status, setStatus] = useState<ConnStatus>("connecting");
  const [synced, setSynced] = useState(false);
  const [name, setNameState] = useState("Untitled board");
  const [stack, setStack] = useState({ canUndo: false, canRedo: false });

  useEffect(() => {
    const doc = new Y.Doc();
    const map = doc.getMap<Item>("items");
    const meta = doc.getMap<string>("meta");
    const undo = new Y.UndoManager(map, { trackedOrigins: new Set([LOCAL]), captureTimeout: 400 });
    const provider = new WebsocketProvider(WS_URL, room, doc, { connect: true });
    live.current = { doc, provider, items: map, meta, undo };

    provider.awareness.setLocalStateField("user", { name: user.name, color: user.color });
    provider.awareness.setLocalStateField("cursor", null);
    provider.awareness.setLocalStateField("selection", []);

    const syncItems = () => setItems(sortItems(Array.from(map.values())));
    const syncMeta = () => setNameState(meta.get("name") || "Untitled board");
    const syncStack = () => setStack({ canUndo: undo.undoStack.length > 0, canRedo: undo.redoStack.length > 0 });
    const syncPeers = () => {
      const out: Peer[] = [];
      provider.awareness.getStates().forEach((s, clientId) => {
        if (clientId === doc.clientID || !s.user) return;
        out.push({
          clientId,
          name: s.user.name,
          color: s.user.color,
          cursor: s.cursor ?? null,
          selection: s.selection ?? [],
        });
      });
      setPeers(out);
    };

    map.observe(syncItems);
    meta.observe(syncMeta);
    provider.awareness.on("change", syncPeers);
    undo.on("stack-item-added", syncStack);
    undo.on("stack-item-popped", syncStack);
    undo.on("stack-cleared", syncStack);
    provider.on("status", ({ status: s }: { status: string }) =>
      setStatus(s === "connected" ? "connected" : s === "connecting" ? "connecting" : "offline")
    );
    provider.on("sync", (s: boolean) => setSynced(s));
    syncItems();
    syncMeta();

    return () => {
      provider.awareness.setLocalState(null);
      provider.destroy();
      doc.destroy();
      live.current = null;
    };
    // The room is the identity of the document; user changes are pushed below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room]);

  useEffect(() => {
    live.current?.provider.awareness.setLocalStateField("user", { name: user.name, color: user.color });
  }, [user.name, user.color]);

  const run = useCallback((fn: (l: Live) => void) => {
    const l = live.current;
    if (!l) return;
    l.doc.transact(() => fn(l), LOCAL);
  }, []);

  const topZ = (l: Live) => {
    let z = 0;
    l.items.forEach((i) => (z = Math.max(z, i.z)));
    return z;
  };

  const add = useCallback(
    (input: Item | Item[]) =>
      run((l) => {
        let z = topZ(l);
        for (const item of Array.isArray(input) ? input : [input]) l.items.set(item.id, { ...item, z: ++z });
      }),
    [run]
  );

  const patch = useCallback(
    (id: string, p: Partial<Item>) =>
      run((l) => {
        const cur = l.items.get(id);
        if (cur) l.items.set(id, { ...cur, ...p });
      }),
    [run]
  );

  const patchMany = useCallback(
    (all: Record<string, Partial<Item>>) =>
      run((l) => {
        for (const [id, p] of Object.entries(all)) {
          const cur = l.items.get(id);
          if (cur) l.items.set(id, { ...cur, ...p });
        }
      }),
    [run]
  );

  const remove = useCallback(
    (ids: string[]) =>
      run((l) => {
        const gone = new Set(ids);
        ids.forEach((id) => l.items.delete(id));
        // Arrows lose their link when the shape they point at is deleted.
        l.items.forEach((i, id) => {
          if (i.type === "arrow" && ((i.from && gone.has(i.from)) || (i.to && gone.has(i.to)))) {
            l.items.set(id, { ...i, from: i.from && gone.has(i.from) ? undefined : i.from, to: i.to && gone.has(i.to) ? undefined : i.to });
          }
        });
      }),
    [run]
  );

  const bringToFront = useCallback(
    (ids: string[]) =>
      run((l) => {
        let z = topZ(l);
        ids.forEach((id) => {
          const cur = l.items.get(id);
          if (cur) l.items.set(id, { ...cur, z: ++z });
        });
      }),
    [run]
  );

  const sendToBack = useCallback(
    (ids: string[]) =>
      run((l) => {
        let z = 0;
        l.items.forEach((i) => (z = Math.min(z, i.z)));
        ids.forEach((id) => {
          const cur = l.items.get(id);
          if (cur) l.items.set(id, { ...cur, z: --z });
        });
      }),
    [run]
  );

  const transact = useCallback((fn: () => void) => run(() => fn()), [run]);
  const stopCapturing = useCallback(() => live.current?.undo.stopCapturing(), []);
  const undo = useCallback(() => live.current?.undo.undo(), []);
  const redo = useCallback(() => live.current?.undo.redo(), []);
  const setName = useCallback((n: string) => run((l) => l.meta.set("name", n.slice(0, 60))), [run]);
  const setCursor = useCallback((p: Point | null) => live.current?.provider.awareness.setLocalStateField("cursor", p), []);
  const setSelection = useCallback((ids: string[]) => live.current?.provider.awareness.setLocalStateField("selection", ids), []);

  return useMemo(
    () => ({
      items,
      peers,
      status,
      synced,
      name,
      canUndo: stack.canUndo,
      canRedo: stack.canRedo,
      add,
      patch,
      patchMany,
      remove,
      bringToFront,
      sendToBack,
      transact,
      stopCapturing,
      undo,
      redo,
      setName,
      setCursor,
      setSelection,
    }),
    [items, peers, status, synced, name, stack, add, patch, patchMany, remove, bringToFront, sendToBack, transact, stopCapturing, undo, redo, setName, setCursor, setSelection]
  );
}
