const nodemailer = require("nodemailer");
const { smtpUser, smtpPass, emailFrom } = require("../config/env");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: smtpUser,
    pass: smtpPass,
  },
});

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

module.exports = sendEmail;
