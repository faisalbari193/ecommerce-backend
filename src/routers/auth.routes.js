const express = require("express");
const router = express.Router();
const {
  registerController,
  verifyOtpController,
  resendVerificationOtpController,
  loginController,
  meController,
  isAdminController,
  logoutController,
  forgotPasswordController,
  resetPasswordController,
} = require("../controllers/auth.controller");
const { isAuthenticated } = require("../middlewares/auth.middleware");

router.post("/register", registerController);
router.post("/verify-otp", verifyOtpController);
router.post("/resend-verification-otp", resendVerificationOtpController);
router.post("/login", loginController);
router.get("/me", isAuthenticated, meController);
router.get("/isAdmin", isAuthenticated, isAdminController);
router.post("/logout", logoutController);
router.post("/forgot-password", forgotPasswordController);
router.post("/reset-password", resetPasswordController);

module.exports = router;