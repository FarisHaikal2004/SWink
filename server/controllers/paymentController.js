import { basename } from "node:path";
import { unlink } from "node:fs/promises";
import pool from "../config/database.js";
import { receiptDirectory } from "../middleware/uploadPaymentReceipt.js";

const readId = (value) => (/^[1-9]\d{0,9}$/.test(value) ? Number(value) : null);

export async function uploadPaymentReceipt(req, res, next) {
  const id = readId(req.params.id);
  if (!id) {
    if (req.file?.path) await unlink(req.file.path);
    return res.status(400).json({ message: "Invalid quotation ID." });
  }
  if (!req.file) {
    return res.status(400).json({ message: "A payment receipt is required." });
  }

  let connection;
  let saved = false;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [rows] = await connection.execute(
      `SELECT status FROM quotations
       WHERE quotation_id = ? AND customer_id = ?
       FOR UPDATE`,
      [id, req.user.id],
    );
    if (!rows[0]) {
      await connection.rollback();
      return res.status(404).json({ message: "Quotation not found." });
    }
    if (!["Approved – Waiting for Payment", "Payment Rejected"].includes(rows[0].status)) {
      await connection.rollback();
      return res.status(400).json({ message: "A payment receipt cannot be uploaded for this status." });
    }

    await connection.execute(
      `UPDATE quotations
       SET status = 'Pending Payment Verification',
           payment_status = 'Pending Verification',
           payment_receipt_path = ?,
           receipt_uploaded_at = NOW(),
           payment_reject_reason = NULL
       WHERE quotation_id = ?`,
      [`uploads/payment-receipts/${req.file.filename}`, id],
    );
    await connection.execute(
      `INSERT INTO quotation_status_history (quotation_id, status, changed_by)
       VALUES (?, 'Pending Payment Verification', ?)`,
      [id, req.user.email],
    );
    await connection.commit();
    saved = true;
    return res.json({ id, status: "Pending Payment Verification", paymentStatus: "Pending Verification" });
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Failed to roll back payment receipt upload:", rollbackError);
      }
    }
    return next(error);
  } finally {
    connection?.release();
    if (!saved) {
      await unlink(req.file.path).catch((error) => {
        if (error.code !== "ENOENT") console.error("Failed to remove rejected payment receipt:", error);
      });
    }
  }
}

export async function viewPaymentReceipt(req, res) {
  const id = readId(req.params.quotationId);
  if (!id) return res.status(400).json({ message: "Invalid quotation ID." });
  const [rows] = await pool.execute(
    "SELECT payment_receipt_path FROM quotations WHERE quotation_id = ?",
    [id],
  );
  if (!rows[0]?.payment_receipt_path) {
    return res.status(404).json({ message: "Payment receipt not found." });
  }

  const fileName = basename(rows[0].payment_receipt_path);
  return res.sendFile(fileName, { root: receiptDirectory }, (error) => {
    if (error && !res.headersSent) {
      res.status(404).json({ message: "The payment receipt file is no longer on the server." });
    }
  });
}
