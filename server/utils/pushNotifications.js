import * as webpush from "web-push";
import pool from "../config/database.js";

export async function sendPushNotification(customerId, title, body) {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) {
    console.warn("Web Push not sent: VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY are not configured.");
    return;
  }

  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:notifications@swink.local",
    publicKey,
    privateKey,
  );
  const [subscriptions] = await pool.execute(
    "SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE customer_id = ?",
    [customerId],
  );
  await Promise.all(subscriptions.map(async (subscription) => {
    try {
      await webpush.sendNotification(
        {
          endpoint: subscription.endpoint,
          keys: { p256dh: subscription.p256dh, auth: subscription.auth },
        },
        JSON.stringify({ title, body, url: "/dashboard/quotations" }),
      );
    } catch (error) {
      console.error(`Could not send web push notification to subscription ${subscription.id}:`, error);
      if ([404, 410].includes(error.statusCode)) {
        await pool.execute("DELETE FROM push_subscriptions WHERE id = ?", [subscription.id]);
      }
    }
  }));
}

export async function notifyCustomer(customerId, quotationId, type, title, body) {
  if (!customerId) return;
  try {
    await pool.execute(
      `INSERT INTO notifications (customer_id, quotation_id, type, message)
       VALUES (?, ?, ?, ?)`,
      [customerId, quotationId, type, body],
    );
  } catch (error) {
    console.error(`Could not save in-app notification for quotation ${quotationId}:`, error);
  }

  try {
    await sendPushNotification(customerId, title, body);
  } catch (error) {
    console.error(`Could not send push notification for quotation ${quotationId}:`, error);
  }
}
