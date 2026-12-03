import "server-only";

import nodemailer from "nodemailer";

interface NotificationEmail {
  to: string;
  title: string;
  message: string;
  href: string;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export async function sendNotificationEmail({
  to,
  title,
  message,
  href,
}: NotificationEmail): Promise<void> {
  const host = process.env.NOTIFICATION_SMTP_HOST;
  const port = Number(process.env.NOTIFICATION_SMTP_PORT ?? "587");
  const user = process.env.NOTIFICATION_SMTP_USER;
  const password = process.env.NOTIFICATION_SMTP_PASSWORD;
  const from = process.env.NOTIFICATION_FROM_EMAIL;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

  if (!host || !from || !siteUrl)
    throw new Error(
      "Configure NOTIFICATION_SMTP_HOST, NOTIFICATION_FROM_EMAIL, and NEXT_PUBLIC_SITE_URL.",
    );
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("NOTIFICATION_SMTP_PORT must be a valid port number.");
  if (Boolean(user) !== Boolean(password))
    throw new Error("Set both NOTIFICATION_SMTP_USER and NOTIFICATION_SMTP_PASSWORD.");

  const site = new URL(siteUrl);
  if (!["http:", "https:"].includes(site.protocol))
    throw new Error("NEXT_PUBLIC_SITE_URL must use HTTP or HTTPS.");

  const link = new URL(href, site).toString();
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: process.env.NOTIFICATION_SMTP_SECURE === "true" || port === 465,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    ...(user && password ? { auth: { user, pass: password } } : {}),
  });

  await transporter.sendMail({
    from: { name: "TeamFlow", address: from },
    to,
    subject: title,
    text: `${message}\n\nOpen TeamFlow: ${link}`,
    html: `<p>${escapeHtml(message)}</p><p><a href="${escapeHtml(link)}">Open TeamFlow</a></p>`,
  });
}
