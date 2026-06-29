require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const connectDB = require("./src/config/db");

const app = express();

connectDB();

app.use(cors());

app.use(express.json());

app.use("/api/auth", require("./src/routes/authRoutes"));
app.use("/api/problems", require("./src/routes/problemRoutes"));
app.use("/api/ai", require("./src/routes/aiRoutes"));
app.use("/api/judge", require("./src/routes/judgeRoutes"));
app.use("/api/submit", require("./src/routes/submitRoutes"));

const fs = require("fs");
const frontendDistPath = path.join(__dirname, "../frontend/dist");

// Serve static assets in production if they exist
if (process.env.NODE_ENV === "production" && fs.existsSync(frontendDistPath)) {
  app.use(express.static(frontendDistPath));

  app.get(/.*/, (req, res) => {
    res.sendFile(path.resolve(frontendDistPath, "index.html"));
  });
} else {
  app.get("/", (req, res) => {
    res.json({ message: "CP AI Assistant API is running" });
  });
}

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
