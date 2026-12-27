const express = require("express");
const router = express.Router();
const {
  registerController,
  verifyOtpController,
  resendVerificationOtpController,
  loginController,
  meController,
  logoutController,
} = require("../controllers/auth.controller");
// const { isAuthenticated } = require("../middlewares/auth.middleware");

router.post("/register", registerController);
router.post("/verify-otp", verifyOtpController);
router.post("/resend-verification-otp", resendVerificationOtpController);
router.post("/login", loginController);
// router.get("/me", meController);
router.post("/logout",  logoutController);

module.exports = router;