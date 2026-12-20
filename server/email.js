import nodemailer from "nodemailer";

export function createMailer(env = process.env, request = globalThis.fetch) {
  // Use Brevo when configured
  if (env.BREVO_API_KEY && env.BREVO_SENDER_EMAIL) {
    return {
      async sendMail({ to, subject, text, html }) {
        const response = await request("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: {
            "api-key": env.BREVO_API_KEY,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            sender: {
              name: "DevConnect",
              email: env.BREVO_SENDER_EMAIL,
            },
            to: [{ email: to }],
            subject,
            ...(html ? { htmlContent: html } : { textContent: text }),
          }),
          signal: AbortSignal.timeout(10000),
        });

        if (!response.ok) {
          throw new Error(
            "Brevo email request failed (HTTP " + response.status + ")",
          );
        }
      },
    };
  }

  // Existing SMTP support for local development
  if (!env.SMTP_HOST || !env.SMTP_FROM) {
    return null;
  }

  return nodemailer.createTransport(
    {
      host: env.SMTP_HOST,
      port: Number(env.SMTP_PORT || 587),
      secure: env.SMTP_SECURE === "true",
      ...(env.SMTP_USER
        ? {
            auth: {
              user: env.SMTP_USER,
              pass: env.SMTP_PASS,
            },
          }
        : {}),
    },
    { from: env.SMTP_FROM },
  );
}

export function buildActionMessage(kind, url) {
  const verify = kind === "verify";

  const subject = verify
    ? "Verify your DevConnect email"
    : "Reset your DevConnect password";

  const label = verify ? "Verify email" : "Reset password";

  const safeUrl = url
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

  return {
    subject,

    text:
      subject +
      ". Open within one hour: " +
      url +
      "\nIf you didn't request this, ignore this email.",

    html: `
      <div style="
        font-family: Arial, sans-serif;
        max-width: 520px;
        margin: auto;
        padding: 32px;
        color: #182133;
      ">
        <h2 style="color: #6957e5;">
          DevConnect
        </h2>

        <h1 style="font-size: 24px;">
          ${subject}
        </h1>

        <p>
          Click below to continue.
          This link expires in one hour.
        </p>

        <p>
          <a href="${safeUrl}" style="
            display: inline-block;
            padding: 14px 24px;
            background: #6957e5;
            color: white;
            border-radius: 8px;
            text-decoration: none;
          ">
            ${label}
          </a>
        </p>

        <p>
          If you didn't request this,
          you can ignore this email.
        </p>

        <hr style="border: 0; border-top: 1px solid #ddd;">

        <p style="color: #697386;">
          DevConnect · Build together
        </p>
      </div>
    `,
  };
}
