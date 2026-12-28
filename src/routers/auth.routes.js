const express = require("express");
const router = express.Router();
const {
  registerController,
  verifyOtpController,
  resendVerificationOtpController,
  loginController,
  logoutController,
} = require("../controllers/auth.controller");

router.post("/register", registerController);
router.post("/verify-otp", verifyOtpController);
router.post("/resend-verification-otp", resendVerificationOtpController);
router.post("/login", loginController);
router.post("/logout", logoutController);

module.exports = router;