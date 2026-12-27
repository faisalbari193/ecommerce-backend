const crypto = require("node:crypto");
const { sessionSecret } = require("../config/env");

const EMAIL_OTP_TTL_MS = 10 * 60 * 1000;

const createEmailOtp = () => {
  const otp = crypto.randomInt(100000, 1000000).toString();
  const otpHash = crypto.createHmac("sha256", sessionSecret).update(otp).digest("hex");

  return {
    otp,
    otpHash,
    expiresAt: new Date(Date.now() + EMAIL_OTP_TTL_MS),
  };
};

const isEmailOtpValid = (otp, storedOtpHash) => {
  if (!/^[a-f\d]{64}$/i.test(storedOtpHash)) {
    return false;
  }

  const suppliedOtpHash = crypto.createHmac("sha256", sessionSecret).update(String(otp)).digest("hex");

  return crypto.timingSafeEqual(
    Buffer.from(storedOtpHash, "hex"),
    Buffer.from(suppliedOtpHash, "hex"),
  );
};

module.exports = { createEmailOtp, isEmailOtpValid };
