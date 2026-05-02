import express from "express";
import {
  subscribeToUser,
  getMySubscriptions,
  getSubscribers,
  unsubscribeFromUser,
  toggleNotifications,
} from "../controllers/subscriptionController.js";
import { verifyToken } from "../middlewares/authMiddleware.js";

const router = express.Router();

// POST: Subscribe to a user
router.post("/:userId", verifyToken, subscribeToUser);

// GET: Get all subscriptions of logged-in user
router.get("/", verifyToken, getMySubscriptions);

// GET: Get all subscribers of a user
router.get("/subscribers/:userId", getSubscribers);

// DELETE: Unsubscribe from a user
router.delete("/:userId", verifyToken, unsubscribeFromUser);

// PUT: Toggle notification preferences
router.put("/:userId/notifications", verifyToken, toggleNotifications);

export default router;
