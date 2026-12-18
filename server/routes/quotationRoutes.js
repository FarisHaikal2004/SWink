import { Router } from "express";
import { createQuotation } from "../controllers/quotationController.js";
import {
  handleArtworkUploadError,
  uploadArtwork,
} from "../middleware/uploadArtwork.js";
import { validateQuotation } from "../middleware/validateQuotation.js";
import { requireRole } from "../middleware/auth.js";
import { uploadPaymentReceipt } from "../controllers/paymentController.js";
import {
  handlePaymentReceiptUploadError,
  uploadPaymentReceipt as receivePaymentReceipt,
} from "../middleware/uploadPaymentReceipt.js";

const router = Router();

router.post(
  "/",
  requireRole("user"),
  uploadArtwork.array("artwork"),
  handleArtworkUploadError,
  validateQuotation,
  createQuotation,
);

router.post(
  "/customer/:id/payment-receipt",
  requireRole("user"),
  receivePaymentReceipt.single("receipt"),
  handlePaymentReceiptUploadError,
  uploadPaymentReceipt,
);

export default router;
