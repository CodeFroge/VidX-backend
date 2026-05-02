import express from "express";
import dotenv from "dotenv";
import morgan from "morgan";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import path from "path";
import { fileURLToPath } from "url";

// Config & Utils
import connectDB from "./config/db.js";
import { errorHandler, notFound } from "./middlewares/errorMiddleware.js";

// Route Imports
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import videoRoutes from "./routes/videoRoutes.js";
import commentRoutes from "./routes/commentRoutes.js";
import likeRoutes from "./routes/likeRoutes.js";
import subscriptionRoutes from "./routes/subscriptionRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import playlistRoutes from "./routes/playlistRoutes.js";
import storyRoutes from "./routes/storyRoutes.js";
import channelRoutes from "./routes/channelRoutes.js";
dotenv.config();

// Fix for __dirname in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Connect to DB
connectDB();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use("/uploads", express.static("uploads"));

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  })
);

app.use(helmet());
app.use(morgan("dev"));

/**
 * ✅ CORS-FRIENDLY STATIC VIDEO/IMAGE FILES
 * This ensures video & thumbnail files load without CORS issues
 */
app.use(
  "/uploads",
  express.static(path.join(__dirname, "uploads"), {
    setHeaders: (res, filePath) => {
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
      res.setHeader(
        "Content-Security-Policy",
        "default-src *; media-src *; img-src * data: blob:;"
      );
    },
  })
);

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/videos", videoRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/likes", likeRoutes);
app.use("/api/subscriptions", subscriptionRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/playlists", playlistRoutes);
app.use("/api/stories", storyRoutes);
app.use("/api/channel", channelRoutes);

// Health Check
app.get("/health", (req, res) => {
  res.status(200).json({ message: "Server is running" });
});

// Diagnostic endpoint for troubleshooting
app.get("/api/diagnostics", async (req, res) => {
  try {
    const Video = (await import("./models/Video.js")).default;
    const totalVideos = await Video.countDocuments();
    const publicVideos = await Video.countDocuments({ visibility: "public" });
    const allVideos = await Video.find().select("title visibility").limit(10);

    res.status(200).json({
      message: "Server diagnostic info",
      database: {
        totalVideos,
        publicVideos,
        recentVideos: allVideos
      },
      config: {
        nodeEnv: process.env.NODE_ENV,
        serverPort: process.env.PORT,
        clientUrl: process.env.CLIENT_URL
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Error Handling
app.use(notFound);
app.use(errorHandler);

// Start Server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
});
