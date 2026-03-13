import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { createServer } from "http";
import { Server } from "socket.io";
import Database from "better-sqlite3";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize SQLite database
const db_sqlite = new Database("ratings.db");
db_sqlite.exec(`
  CREATE TABLE IF NOT EXISTS ratings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    value INTEGER NOT NULL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer);
  const PORT = 3000;

  // API route to proxy Google Sheets CSV
  app.get("/api/blogs", async (req, res) => {
    const SHEET_CSV_URL = 'https://docs.google.com/spreadsheets/d/1oPPJ-y6kYS_mXbNqx9jvyBQn271FzN5Z25I2QsNVwaQ/export?format=csv';
    try {
      const response = await fetch(SHEET_CSV_URL);
      if (!response.ok) {
        throw new Error(`Failed to fetch from Google Sheets: ${response.statusText}`);
      }
      const data = await response.text();
      res.header("Content-Type", "text/csv");
      res.send(data);
    } catch (error) {
      console.error("Error proxying Google Sheet:", error);
      res.status(500).json({ error: "Failed to fetch blogs from source" });
    }
  });

  // Helper to get rating stats
  const getRatingStats = () => {
    const stats = db_sqlite.prepare(`
      SELECT 
        COUNT(*) as totalCount, 
        AVG(value) as averageRating 
      FROM ratings
    `).get() as { totalCount: number; averageRating: number | null };
    
    return {
      totalCount: stats.totalCount,
      averageRating: stats.averageRating ? Number(stats.averageRating.toFixed(1)) : 0
    };
  };

  // Socket.io logic
  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);
    
    // Send initial stats
    socket.emit("rating:stats", getRatingStats());

    socket.on("rating:submit", (value: number) => {
      if (value >= 1 && value <= 5) {
        db_sqlite.prepare("INSERT INTO ratings (value) VALUES (?)").run(value);
        // Broadcast updated stats to everyone
        io.emit("rating:stats", getRatingStats());
      }
    });

    socket.on("disconnect", () => {
      console.log("User disconnected:", socket.id);
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
