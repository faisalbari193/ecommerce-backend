const bcrypt = require("bcryptjs");
const { v4: uuidv4, validate: isUuid } = require("uuid");
const User = require("../models/user.model");
const asyncHandler = require("../utils/asyncHandler");
const apiResponse = require("../utils/apiResponse");
const { sendVerificationOtp, sendPasswordResetOtp } = require("../helper/sendEmail");
const { nodeEnv } = require("../config/env");

// POST /api/auth/register
exports.registerController = asyncHandler(async (req, res) => {
  const { email, username, password } = req.body;

  if (!email || !username || !password) {
    return apiResponse(res, 400, "Email, username and password are required");
  }

  const existingUser = await User.findOne({
    $or: [{ email: email.toLowerCase() }, { username: username.toLowerCase() }],
  });

  if (existingUser) {
    return apiResponse(res, 409, "User already exists");
  }

  const hashedPassword = await bcrypt.hash(password, 12);
  const otp = uuidv4();

  const user = await User.create({
    email: email.toLowerCase(),
    username: username.toLowerCase(),
    password: hashedPassword,
    isActive: false,
    isVerified: false,
    emailVerificationOtp: otp,
  });

  await sendVerificationOtp(user, otp);

  return apiResponse(res, 201, "Registration successful. Verify your email with the OTP we sent.", {
    id: user._id,
    email: user.email,
    username: user.username,
    role: user.role,
    isActive: user.isActive,
    isVerified: user.isVerified,
  });
});

// POST /api/auth/verify-otp
exports.verifyOtpController = asyncHandler(async (req, res) => {
  const { email, otp } = req.body;

  if (!email || !otp) {
    return apiResponse(res, 400, "Email and OTP are required");
  }

  const normalizedOtp = String(otp).toLowerCase();
  if (!isUuid(normalizedOtp)) {
    return apiResponse(res, 400, "OTP must be a valid UUID");
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+emailVerificationOtp");

  if (!user) {
    return apiResponse(res, 404, "User not found");
  }

  if (user.isVerified) {
    return apiResponse(res, 200, "Email is already verified", {
      id: user._id,
      email: user.email,
      username: user.username,
      role: user.role,
      isActive: user.isActive,
      isVerified: user.isVerified,
    });
  }

  if (user.emailVerificationOtp !== normalizedOtp) {
    return apiResponse(res, 400, "Invalid OTP");
  }

  user.isActive = true;
  user.isVerified = true;
  user.emailVerificationOtp = undefined;
  await user.save();

  return apiResponse(res, 200, "Email verified successfully", {
    id: user._id,
    email: user.email,
    username: user.username,
    role: user.role,
    isActive: user.isActive,
    isVerified: user.isVerified,
  });
});

// POST /api/auth/resend-verification-otp
exports.resendVerificationOtpController = asyncHandler(async (req, res) => {
  const { email } = req.body;

  if (!email) {
    return apiResponse(res, 400, "Email is required");
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() });

  if (!user) {
    return apiResponse(res, 200, "If the account exists and is eligible, a new OTP has been sent.");
  }

  if (user.isVerified) {
    return apiResponse(res, 409, "Email is already verified.");
  }

  const otp = uuidv4();
  user.emailVerificationOtp = otp;
  await user.save();

  await sendVerificationOtp(user, otp);

  return apiResponse(res, 200, "A new verification OTP has been sent.");
});

// POST /api/auth/login
exports.loginController = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return apiResponse(res, 400, "Email and password are required");
  }

  const user = await User.findOne({ email: email.toLowerCase() }).select("+password");

  if (!user) {
    return apiResponse(res, 401, "Invalid credentials");
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    return apiResponse(res, 401, "Invalid credentials");
  }

  if (!user.isVerified) {
    return apiResponse(res, 403, "Please verify your email before logging in");
  }

  if (!user.isActive) {
    return apiResponse(res, 403, "Your account is inactive");
  }

  req.session.user = {
    id: user._id.toString(),
    email: user.email,
    username: user.username,
    role: user.role,
  };

  await new Promise((resolve, reject) => {
    req.session.save((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });

  return apiResponse(res, 200, "Logged in successfully", {
    id: user._id,
    email: user.email,
    username: user.username,
    role: user.role,
    isActive: user.isActive,
    isVerified: user.isVerified,
  });
});

// GET /api/auth/me
exports.meController = asyncHandler(async (req, res) => {
  return apiResponse(res, 200, "Current user retrieved successfully", req.user);
});

// GET /api/auth/isAdmin
exports.isAdminController = asyncHandler(async (req, res) => {
  return apiResponse(res, 200, "Admin status retrieved successfully", {
    isAdmin: req.user.role === "admin",
  });
});

// POST /api/auth/logout
exports.logoutController = asyncHandler(async (req, res) => {
  await new Promise((resolve, reject) => {
    req.session.destroy((error) => {
      if (error) {
        reject(error);
        return;
      }

      resolve();
    });
  });

  res.clearCookie("sid", {
    httpOnly: true,
    secure: nodeEnv === "development",
    sameSite: "lax",
    path: "/",
  });

  return apiResponse(res, 200, "Logged out successfully");
});

// POST /api/auth/forgot-password
exports.forgotPasswordController = asyncHandler(async (req, res) => {
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";

  if (!email) {
    return apiResponse(res, 400, "Email is required");
  }

  const user = await User.findOne({ email });
  if (user) {
    const otp = uuidv4();
    user.passwordResetOtp = otp;
    user.passwordResetExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();
    await sendPasswordResetOtp(user, otp);
  }

  return apiResponse(res, 200, "If the account exists, a password reset OTP has been sent.");
});

// POST /api/auth/reset-password
exports.resetPasswordController = asyncHandler(async (req, res) => {
  const { otp, newPassword } = req.body;
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";

  if (!email || !otp || !newPassword) {
    return apiResponse(res, 400, "Email, OTP and new password are required");
  }

  if (typeof newPassword !== "string" || newPassword.length < 8 || newPassword.length > 128) {
    return apiResponse(res, 400, "Password must be between 8 and 128 characters");
  }

  const user = await User.findOne({
    email,
    passwordResetOtp: otp,
    passwordResetExpires: { $gt: new Date() },
  }).select("+passwordResetOtp +passwordResetExpires");

  if (!user) {
    return apiResponse(res, 400, "Invalid or expired password reset OTP");
  }

  user.password = await bcrypt.hash(newPassword, 12);
  user.passwordResetOtp = undefined;
  user.passwordResetExpires = undefined;
  await user.save();

  return apiResponse(res, 200, "Password reset successfully");
});
