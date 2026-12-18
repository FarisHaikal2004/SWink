import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { ensureAdminAccount } from "./controllers/authController.js";
import { addMissingColumns } from "./database/migrate.js";
import adminRoutes from "./routes/adminRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import quotationRoutes from "./routes/quotationRoutes.js";
import pushRoutes from "./routes/pushRoutes.js";

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Railway runs behind a proxy; this lets login cookies be marked HTTPS-only.
app.set("trust proxy", 1);

app.use(express.json());
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/quotations", quotationRoutes);
app.use("/api/push", pushRoutes);
app.use("/api", dashboardRoutes);

// Hidangkan website yang sudah di-build (folder dist)
app.use(express.static(path.join(__dirname, "../dist")));

// Page addresses such as /dashboard, /login and /admin are handled by the React app.
app.use((req, res, next) => {
  if (req.method !== "GET" || req.path.startsWith("/api") || path.extname(req.path)) {
    return next();
  }
  return res.sendFile(path.join(__dirname, "../dist/index.html"), (error) => {
    if (error) next();
  });
});

app.use((error, req, res, next) => {
  console.error("API request failed:", error);

  if (res.headersSent) {
    return next(error);
  }

  return res.status(500).json({ message: "Internal server error" });
});

const port = Number(process.env.PORT) || 3000;

app.listen(port, () => {
  console.log(`SWink API listening on port ${port}`);
});

addMissingColumns().catch((error) => {
  console.error(
    "Could not update the database. Is server/database/schema.sql applied?",
    error.message,
  );
});

ensureAdminAccount().catch((error) => {
  console.error(
    "Could not set up the admin account. Is server/database/schema.sql applied?",
    error.message,
  );
});
