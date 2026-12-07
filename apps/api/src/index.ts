import "dotenv/config";
import cors from "cors";
import express from "express";
import { getHealthReport } from "@ict/core/server";

const app = express();
const PORT = Number(process.env.PORT) || 4000;
const WEB_ORIGIN = process.env.WEB_ORIGIN || "http://localhost:3000";

app.use(cors({ origin: WEB_ORIGIN }));

app.get("/", (_req, res) => {
  res.json({
    ok: true,
    service: "ICT class attendance API",
    web: WEB_ORIGIN,
    health: "/api/health",
    hint: "Class screens live in the Next.js app.",
  });
});

app.get("/api/health", async (_req, res) => {
  const report = await getHealthReport();
  res.status(report.ok ? 200 : 503).json(report);
});

app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});
