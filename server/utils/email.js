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
