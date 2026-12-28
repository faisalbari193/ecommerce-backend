const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const { v4: uuidv4, validate: isUuid } = require("uuid");
const User = require("../models/user.model");
const asyncHandler = require("../utils/asyncHandler");
const apiResponse = require("../utils/apiResponse");
const { sendVerificationOtp } = require("../helper/sendEmail");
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

// POST /api/auth/logout
exports.logoutController = asyncHandler(async (req, res) => {
  const sessionId = req.sessionID;

  if (!sessionId) {
    throw new Error("Session ID is unavailable");
  }

  await mongoose.connection.collection("sessions").deleteOne({ _id: sessionId });
  req.session = null;

  res.clearCookie("sid", {
    httpOnly: true,
    secure: nodeEnv === "production",
    sameSite: "lax",
    path: "/",
  });

  return apiResponse(res, 200, "Logged out successfully");
});
