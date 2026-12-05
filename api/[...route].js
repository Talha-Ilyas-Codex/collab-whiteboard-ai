import express from "express";
import { aiConfigured, aiRouter } from "../server/ai.js";

const app = express();
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "inkboard-api", aiConfigured: aiConfigured(), time: new Date().toISOString() });
});
app.use("/api", aiRouter);

export default app;
