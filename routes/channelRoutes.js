import express from "express";
import {
  createChannel,
  getAllChannels,
  getChannelById,
  updateChannel,
  deleteChannel,
  subscribeChannel,
  unsubscribeChannel,
} from "../controllers/channelController.js";
import { verifyToken } from "../middlewares/authMiddleware.js";
import upload from "../middlewares/uploadMiddleware.js";
const router = express.Router();

router.post(
  "/createChannel",
  verifyToken,
  upload.fields([
    { name: "banner", maxCount: 1 },
    { name: "profileImage", maxCount: 1 },
  ]),
  createChannel
);
router.get("/getAllChannels", getAllChannels);
router.get("/getChannelbyId/:id", getChannelById);
router.put("/updateChannelById/:id", verifyToken, updateChannel);
router.delete("/deleteChannelById/:id", verifyToken, deleteChannel);

router.put("/subscribeChannle/:id", verifyToken, subscribeChannel);
router.put("/unsubscribeChannel/:id", verifyToken, unsubscribeChannel);

export default router;
