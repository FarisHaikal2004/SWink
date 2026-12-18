import { Router } from "express";
import {
  getCustomerQuotationDetails,
  getCustomerQuotations,
  getProducts,
} from "../controllers/dashboardController.js";
import {
  listCustomerNotifications,
  markCustomerNotificationRead,
} from "../controllers/pushController.js";
import { requireRole } from "../middleware/auth.js";

const router = Router();

router.get("/products", getProducts);
router.get("/customer/quotations", requireRole("user"), getCustomerQuotations);
router.get("/customer/quotations/:id", requireRole("user"), getCustomerQuotationDetails);
router.get("/customer/notifications", requireRole("user"), listCustomerNotifications);
router.patch("/customer/notifications/:id/read", requireRole("user"), markCustomerNotificationRead);

export default router;
