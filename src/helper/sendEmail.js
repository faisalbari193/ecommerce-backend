const nodemailer = require("nodemailer");
const { smtpUser, smtpPass, emailFrom } = require("../config/env");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: smtpUser,
    pass: smtpPass,
  },
});

const escapeHtml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const createEmailTemplate = ({
  title,
  preheader = "",
  eyebrow = "E-Commerce",
  message,
  code,
  note,
  footerText = "If you did not request this email, you can safely ignore it.",
}) => {
  const safeTitle = escapeHtml(title);
  const safePreheader = escapeHtml(preheader);
  const safeEyebrow = escapeHtml(eyebrow);
  const safeMessage = escapeHtml(message);
  const safeCode = escapeHtml(code);
  const safeNote = escapeHtml(note);
  const safeFooterText = escapeHtml(footerText);

  return `
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${safeTitle}</title>
  </head>
  <body style="margin:0; padding:0; background-color:#f3f4f6; color:#111827; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <div style="display:none; max-height:0; overflow:hidden; opacity:0;">${safePreheader}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%; background-color:#f3f4f6;">
      <tr>
        <td align="center" style="padding:40px 16px;">
          <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%; max-width:600px; border-collapse:separate;">
            <tr>
              <td align="center" style="padding:0 0 24px;">
                <div style="color:#111827; font-size:20px; font-weight:800; letter-spacing:-0.3px;">E-Commerce</div>
              </td>
            </tr>
            <tr>
              <td style="overflow:hidden; background-color:#ffffff; border:1px solid #e5e7eb; border-radius:16px;">
                <div style="height:5px; background-color:#4f46e5; font-size:0; line-height:0;">&nbsp;</div>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td style="padding:40px 40px 36px;">
                      <div style="margin:0 0 12px; color:#4f46e5; font-size:12px; line-height:16px; font-weight:800; letter-spacing:1.2px; text-transform:uppercase;">${safeEyebrow}</div>
                      <h1 style="margin:0 0 16px; color:#111827; font-size:28px; line-height:36px; font-weight:800; letter-spacing:-0.6px;">${safeTitle}</h1>
                      <p style="margin:0 0 28px; color:#4b5563; font-size:16px; line-height:26px;">${safeMessage}</p>
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                        <tr>
                          <td align="center" style="padding:22px 16px; background-color:#eef2ff; border:1px solid #c7d2fe; border-radius:12px;">
                            <div style="color:#312e81; font-family:monospace; font-size:17px; line-height:28px; font-weight:800; letter-spacing:1px; overflow-wrap:anywhere;">${safeCode}</div>
                          </td>
                        </tr>
                      </table>
                      <p style="margin:24px 0 0; color:#6b7280; font-size:14px; line-height:22px;">${safeNote}</p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td align="center" style="padding:24px 20px 0;">
                <p style="margin:0; color:#9ca3af; font-size:12px; line-height:20px;">${safeFooterText}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`.trim();
};

const sendEmail = async ({ to, subject, text, html }) => {
  if (!smtpUser || !smtpPass) {
    throw new Error("SMTP_USER and SMTP_PASS must be configured to send email");
  }

  return transporter.sendMail({
    from: emailFrom || smtpUser,
    to,
    subject,
    text,
    html,
  });
};

const sendVerificationOtp = (user, otp) =>
  sendEmail({
    to: user.email,
    subject: "Verify your email address",
    text: `Your email verification code is ${otp}.`,
    html: createEmailTemplate({
      title: "Verify your email",
      preheader: `Your verification code is ${otp}.`,
      eyebrow: "Email verification",
      message: "Use the verification code below to verify your email address and complete account setup.",
      code: otp,
      note: "For security, never share this code with anyone.",
    }),
  });

const sendPasswordResetOtp = (user, otp) =>
  sendEmail({
    to: user.email,
    subject: "Reset your password",
    text: `Use this OTP to reset your password: ${otp}. It expires in 15 minutes.`,
    html: createEmailTemplate({
      title: "Reset your password",
      preheader: "Your password reset OTP is ready.",
      eyebrow: "Password reset",
      message: "Use the OTP below to reset your password.",
      code: otp,
      note: "This OTP expires in 15 minutes. If you did not request a password reset, you can ignore this email.",
    }),
  });

module.exports = { sendEmail, sendVerificationOtp, sendPasswordResetOtp };
