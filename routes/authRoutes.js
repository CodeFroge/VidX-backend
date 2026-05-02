import express from "express";
import { verifyToken, verifyAdmin } from "../middlewares/authMiddleware.js";
import {
  deleteUser,
  getAllUsers,
  getProfile,
  loginUser,
  registerUser,
  googleAuth,
  updateProfile,
  updateUserRole,
  verifyOTP,
  resendOTP,
} from "../controllers/authController.js";
import upload from "../middlewares/uploadMiddleware.js";

const router = express.Router();

router.post("/register", registerUser);
// OTP endpoints are disabled for now
router.post("/verify-otp", verifyOTP);
router.post("/resend-otp", resendOTP);
router.post("/login", loginUser);
router.post("/google", googleAuth);
router.get("/profile", verifyToken, getProfile);
router.put("/updateProfile", verifyToken, upload.single("image"), updateProfile);
router.get("/users", verifyToken, verifyAdmin, getAllUsers);
router.delete("/users/:id", verifyToken, verifyAdmin, deleteUser);
router.put("/users/:id/role", verifyToken, verifyAdmin, updateUserRole);

export default router;
