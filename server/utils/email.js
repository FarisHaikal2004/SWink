import nodemailer from "nodemailer";

export async function sendQuotationApprovedEmail({ to, name, totalPrice }) {
  if (!to) {
    console.log("Quotation approved, but the customer email is unavailable.");
    return;
  }

  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.MAIL_FROM;

  if (!host || !port || !user || !pass || !from) {
    console.log(
      `Email not sent (SMTP env missing). Approved quotation for ${name || "customer"}; total price: RM ${Number(totalPrice).toFixed(2)}; recipient: ${to}`,
    );
    return;
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from,
    to,
    subject: "Your SWink quotation has been approved",
    text:
      `Hello ${name || "Customer"},\n\n` +
      `Your quotation has been approved. Total Price: RM ${Number(totalPrice).toFixed(2)}.\n` +
      "Please pay the full amount before production begins.\n\nSWink",
  });
}

export async function sendQuotationRejectedEmail({
  to,
  name,
  reason,
  paymentRejected = false,
}) {
  const subject = paymentRejected
    ? "Your SWink payment receipt needs attention"
    : "Your SWink quotation request update";
  const message = paymentRejected
    ? "Your payment receipt was rejected."
    : "Your quotation request was rejected.";

  if (!to) {
    console.log(`${message} Customer email is unavailable. Remark: ${reason}`);
    return;
  }

  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.MAIL_FROM;

  if (!host || !port || !user || !pass || !from) {
    console.log(
      `Email not sent (SMTP env missing). ${message} Recipient: ${to}; remark: ${reason}`,
    );
    return;
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
  await transporter.sendMail({
    from,
    to,
    subject,
    text: `Hello ${name || "Customer"},\n\n${message}\nRemark: ${reason}\n\nSWink`,
  });
}
