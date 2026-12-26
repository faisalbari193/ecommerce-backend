require("dotenv").config();

module.exports = {
  port: process.env.PORT || 5000,
  mongoUri: process.env.MONGO_URI,
  sessionSecret: process.env.SESSION_SECRET || "change-me-in-env",
  nodeEnv: process.env.NODE_ENV || "development",
  smtpUser: process.env.SMTP_USER,
  smtpPass: process.env.SMTP_PASS,
  emailFrom: process.env.EMAIL_FROM,
};
