require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");
const swaggerUi = require("swagger-ui-express");
const rateLimit = require("express-rate-limit");
const authRoutes = require("./routes/auth");
const userRoutes = require("./routes/users");
const prisma = require("./config/database");
const errorHandler = require("./middleware/error-handler");

const app = express();
app.disable("x-powered-by");
app.use(cors());
app.use(express.json({ limit: "1mb"}));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 300 }));

const swaggerDocument = {
  openapi: "3.0.0",
  info: { title: "Task Management API", version: "1.0.0" },
  servers: [{ url: "http://localhost:3000" }],
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" }
    }
  },
  security: [{ bearerAuth: [] }],
  paths: {
    "/api/auth/register": { post: { summary: "Register user", tags: ["Auth"], security: [] } },
    "/api/auth/login": { post: { summary: "Login", tags: ["Auth"], security: [] } },
    "/api/users/me": { get: { summary: "Current user", tags: ["Users"] } },
    "/api/users": { get: { summary: "List users", tags: ["Users"] } },
    "/api/tasks": {
      get: { summary: "List tasks", tags: ["Tasks"] },
      post: { summary: "Create task", tags: ["Tasks"] }
    }
  }
};

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/tasks", require("./routes/tasks"));
app.use("/api/tasks", require("./routes/comments"));
app.use("/api/tasks", require("./routes/files"));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));
app.get("/openapi.json", (req, res) => res.json(swaggerDocument));

app.get("/health", async (req, res) => {
  try {
    await prisma.$queryRawUnsafe("SELECT 1");
    res.json({ success: true, data: { status: "ok", database: "connected" } });
  } catch {
    res.status(503).json({ success: false, error: { message: "Database unavailable" } });
  }
});

app.use(express.static(path.join(__dirname, "public")));
app.get("/", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.use((req, res) => res.status(404).json({ success: false, error: { message: "Route not found" } }));
app.use(errorHandler);

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  console.log(`Task Management API running on http://localhost:${port}`);
});
