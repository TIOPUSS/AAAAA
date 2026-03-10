import { fileURLToPath } from "url";
import { dirname, join } from "path";
import express from "express";
import { createServer } from "http";
import dotenv from "dotenv";
import { registerRoutes } from "./routes";

dotenv.config();

const __filename = typeof import.meta?.url === 'string' ? fileURLToPath(import.meta.url) : __filename ?? '';
const __dirname = typeof import.meta?.dirname === 'string' ? import.meta.dirname : dirname(__filename);

function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
  console.log(`${formattedTime} [${source}] ${message}`);
}

const app = express();

app.set('trust proxy', 1);

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: false, limit: '50mb' }));

(async () => {
  const httpServer = createServer(app);
  const server = await registerRoutes(httpServer, app);

  if (app.get("env") === "development") {
    const { setupVite } = await import("./vite");
    await setupVite(server, app);
  } else {
    const publicPath = join(__dirname, "../dist/public");
    
    app.use(express.static(publicPath, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          res.setHeader('Pragma', 'no-cache');
          res.setHeader('Expires', '0');
        }
        else if (/\.[a-f0-9]{8,}\.(js|css)$/.test(filePath) || filePath.includes('/assets/')) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
        else if (/\.(png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$/.test(filePath)) {
          res.setHeader('Cache-Control', 'public, max-age=604800');
        }
      }
    }));

    app.get("/{*path}", (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.sendFile(join(publicPath, "index.html"));
    });
  }

  const port = Number(process.env.PORT || 5000);

  server.listen(port, "0.0.0.0", () => {
    log(`serving on port ${port}`);
  });
})();
