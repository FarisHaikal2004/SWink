import pool from "../config/database.js";

export function getVapidPublicKey(req, res) {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  if (!publicKey || !process.env.VAPID_PRIVATE_KEY) {
    return res.status(503).json({ message: "Push notifications are not configured." });
  }
  return res.json({ publicKey });
}

export async function savePushSubscription(req, res) {
  const { endpoint, keys } = req.body?.subscription || {};
  if (
    typeof endpoint !== "string" ||
    !endpoint.startsWith("https://") ||
    typeof keys?.p256dh !== "string" ||
    typeof keys?.auth !== "string"
  ) {
    return res.status(400).json({ message: "A valid push subscription is required." });
  }

  const [rows] = await pool.execute(
    "SELECT id FROM push_subscriptions WHERE customer_id = ? AND endpoint = ?",
    [req.user.id, endpoint],
  );
  if (rows[0]) {
    await pool.execute(
      "UPDATE push_subscriptions SET p256dh = ?, auth = ? WHERE id = ?",
      [keys.p256dh, keys.auth, rows[0].id],
    );
  } else {
    await pool.execute(
      `INSERT INTO push_subscriptions (customer_id, endpoint, p256dh, auth)
       VALUES (?, ?, ?, ?)`,
      [req.user.id, endpoint, keys.p256dh, keys.auth],
    );
  }
  return res.status(201).json({ message: "Notifications enabled." });
}

export async function listCustomerNotifications(req, res) {
  const [notifications] = await pool.execute(
    `SELECT id, quotation_id AS quotationId, type, message, created_at AS createdAt
     FROM notifications
     WHERE customer_id = ? AND is_read = 0
     ORDER BY created_at DESC, id DESC`,
    [req.user.id],
  );
  return res.json({ notifications });
}

export async function markCustomerNotificationRead(req, res) {
  const id = /^[1-9]\d{0,9}$/.test(req.params.id) ? Number(req.params.id) : null;
  if (!id) return res.status(400).json({ message: "Invalid notification ID." });

  const [result] = await pool.execute(
    "UPDATE notifications SET is_read = 1 WHERE id = ? AND customer_id = ?",
    [id, req.user.id],
  );
  if (result.affectedRows === 0) {
    return res.status(404).json({ message: "Notification not found." });
  }
  return res.status(204).end();
}
