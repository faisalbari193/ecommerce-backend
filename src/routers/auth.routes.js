const express = require("express");
const router = express.Router();
const {
  registerController,
  verifyEmailController,
  resendVerificationOtpController,
  loginController,
  meController,
  logoutController,
} = require("../controllers/auth.controller");
// const { isAuthenticated } = require("../middlewares/auth.middleware");

router.post("/register", registerController);
router.post("/verify-email", verifyEmailController);
router.post("/resend-verification-otp", resendVerificationOtpController);
router.post("/login", loginController);
// router.get("/me", meController);
router.post("/logout",  logoutController);

module.exports = router;