import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { unlink } from "node:fs/promises";
import { resolve } from "node:path";
import multer from "multer";
import { uploadDirectory } from "./uploadArtwork.js";

const receiptDirectory = resolve(uploadDirectory, "payment-receipts");
const extensionsByMimeType = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "application/pdf": ".pdf",
};

mkdirSync(receiptDirectory, { recursive: true });

export { receiptDirectory };

export const uploadPaymentReceipt = multer({
  storage: multer.diskStorage({
    destination: receiptDirectory,
    filename: (req, file, callback) => {
      callback(null, `${randomUUID()}${extensionsByMimeType[file.mimetype]}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, callback) => {
    if (!Object.hasOwn(extensionsByMimeType, file.mimetype)) {
      const error = new Error("Upload a JPG, PNG, or PDF payment receipt.");
      error.code = "UNSUPPORTED_RECEIPT_TYPE";
      return callback(error);
    }
    return callback(null, true);
  },
});

export async function handlePaymentReceiptUploadError(error, req, res, next) {
  try {
    if (req.file?.path) {
      await unlink(req.file.path).catch((cleanupError) => {
        if (cleanupError.code !== "ENOENT") throw cleanupError;
      });
    }
  } catch (cleanupError) {
    return next(cleanupError);
  }

  if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({ message: "Payment receipt must not exceed 10 MB." });
  }
  if (error instanceof multer.MulterError) {
    return res.status(400).json({ message: error.message });
  }
  if (error.code === "UNSUPPORTED_RECEIPT_TYPE") {
    return res.status(400).json({ message: error.message });
  }
  return next(error);
}
