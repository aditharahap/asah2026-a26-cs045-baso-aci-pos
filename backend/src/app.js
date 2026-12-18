import cors from "cors";
import express from "express";
import routes from "./routes/index.js";
import { corsOptions } from "./config/env.js";

const app = express();

// Hanya front-end di CORS_ORIGIN (mis. domain Vercel) yang boleh memanggil API dari browser.
app.use(cors(corsOptions));
app.use(express.json());

app.get("/health", (req, res) => res.json({ status: "ok" }));
app.use("/api/v1", routes);

app.use((req, res) => res.status(404).json({ success: false, message: "Endpoint tidak ditemukan" }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error("[Unhandled Error]:", err);
  res.status(500).json({ success: false, message: "Terjadi kesalahan pada server" });
});

export default app;
