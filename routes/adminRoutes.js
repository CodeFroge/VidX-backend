import express from "express";

import { verifyToken } from "../middlewares/authMiddleware.js";
import { verifyAdmin } from "../middlewares/authMiddleware.js";
import {
  deleteComment,
  deleteUser,
  deleteVideo,
  getAllUsers,
  getAllVideos,
  getPlatformStats,
  promoteToAdmin,
} from "../controllers/adminController.js";

const router = express.Router();

// Admin routes - protected & admin-only
router.use(verifyToken, verifyAdmin);

router.get("/users", getAllUsers);
router.get("/videos", getAllVideos);
router.get("/stats", getPlatformStats);

router.put("/promote/:id", promoteToAdmin);
router.delete("/users/:id", deleteUser);
router.delete("/videos/:id", deleteVideo);
router.delete("/comments/:id", deleteComment);

export default router;
