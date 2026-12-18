import { Router } from "express";
import {
  getVapidPublicKey,
  savePushSubscription,
} from "../controllers/pushController.js";
import { requireJson, requireRole } from "../middleware/auth.js";

const router = Router();

router.get("/public-key", getVapidPublicKey);
router.post("/subscribe", requireRole("user"), requireJson, savePushSubscription);

export default router;
