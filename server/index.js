import "dotenv/config";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import cors from "cors";
import { WebSocketServer } from "ws";
import { createRequire } from "node:module";
import { setupWSConnection, setPersistence } from "y-websocket/bin/utils";
import { aiRouter, aiConfigured } from "./ai.js";

// y-websocket is CommonJS; load yjs the same way so both share ONE Yjs instance.
const Y = createRequire(import.meta.url)("yjs");

const PORT = Number(process.env.PORT) || 4000;
const ORIGINS = (process.env.CLIENT_ORIGIN || "http://localhost:5173,http://127.0.0.1:5173")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const DATA_DIR = path.resolve(process.env.DATA_DIR || "./data");
const ROOM_RE = /^[A-Za-z0-9-]{3,32}$/;

fs.mkdirSync(DATA_DIR, { recursive: true });

/* ---------- Express: REST API ---------- */

const app = express();
app.set("trust proxy", 1);
app.use(
  cors({
    origin(origin, cb) {
      if (!origin || ORIGINS.includes(origin)) return cb(null, true);
      cb(new Error("Origin not allowed"));
    },
  })
);
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "inkboard-server", aiConfigured: aiConfigured(), time: new Date().toISOString() });
});
app.use("/api", aiRouter);

app.use((err, _req, res, _next) => {
  console.error(err.message);
  res.status(err.message === "Origin not allowed" ? 403 : 500).json({ error: err.message });
});

/* ---------- Yjs persistence: one file per room ---------- */

const roomFile = (name) => path.join(DATA_DIR, `${name.replace(/[^A-Za-z0-9-]/g, "_")}.ydoc`);

function saveDoc(name, ydoc) {
  const file = roomFile(name);
  const tmp = `${file}.tmp`;
  try {
    fs.writeFileSync(tmp, Y.encodeStateAsUpdate(ydoc));
    fs.renameSync(tmp, file);
  } catch (err) {
    console.error("[persist] save failed:", err.message);
  }
}

setPersistence({
  bindState: async (name, ydoc) => {
    const file = roomFile(name);
    if (fs.existsSync(file)) {
      try {
        Y.applyUpdate(ydoc, fs.readFileSync(file));
      } catch (err) {
        console.error("[persist] could not load", name, err.message);
      }
    }
    let timer = null;
    ydoc.on("update", () => {
      clearTimeout(timer);
      timer = setTimeout(() => saveDoc(name, ydoc), 1000);
    });
  },
  writeState: async (name, ydoc) => saveDoc(name, ydoc),
});

/* ---------- HTTP server + WebSocket upgrade for Yjs ---------- */

const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });

server.on("upgrade", (req, socket, head) => {
  const room = (req.url || "/").slice(1).split("?")[0];
  const origin = req.headers.origin;
  if (!ROOM_RE.test(room) || (origin && !ORIGINS.includes(origin))) {
    socket.write("HTTP/1.1 400 Bad Request\r\n\r\n");
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => setupWSConnection(ws, req));
});

server.listen(PORT, () => {
  console.log(`Inkboard server on http://localhost:${PORT}`);
  console.log(`  rooms saved in ${DATA_DIR}`);
  console.log(`  AI: ${aiConfigured() ? "Groq API enabled" : "demo mode (set GROQ_API_KEY for Groq)"}`);
});
