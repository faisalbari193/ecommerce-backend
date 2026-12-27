const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const User = require("../models/user.model");
const asyncHandler = require("../utils/asyncHandler");
const apiResponse = require("../utils/apiResponse");
const { sendVerificationOtp } = require("../helper/sendEmail");
const { createEmailOtp, isEmailOtpValid } = require("../helper/emailOtp");
const { nodeEnv } = require("../config/env");

const MAX_EMAIL_OTP_ATTEMPTS = 5;

const sanitizeUser = (user) => ({
  id: user._id,
  email: user.email,
  username: user.username,
  role: user.role,
  isActive: user.isActive,
  isVerified: user.isVerified,
});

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
  const { otp, otpHash, expiresAt } = createEmailOtp();

  const user = await User.create({
    email: email.toLowerCase(),
    username: username.toLowerCase(),
    password: hashedPassword,
    isActive: false,
    isVerified: false,
    emailVerificationResendAllowed: false,
    emailVerificationOtp: otpHash,
    emailVerificationExpires: expiresAt,
  });

  await sendVerificationOtp(user, otp);

  return apiResponse(res, 201, "Registration successful. Verify your email with the OTP we sent.", sanitizeUser(user));
});

// POST /api/auth/verify-otp
exports.verifyOtpController = asyncHandler(async (req, res) => {
  const { email, otp } = req.body;

  if (!email || !otp) {
    return apiResponse(res, 400, "Email and OTP are required");
  }

  if (!/^\d{6}$/.test(String(otp))) {
    return apiResponse(res, 400, "OTP must be a 6-digit code");
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+emailVerificationOtp +emailVerificationExpires +emailVerificationAttempts +emailVerificationResendAllowed");

  if (!user) {
    return apiResponse(res, 404, "User not found");
  }

  if (user.isVerified) {
    return apiResponse(res, 200, "Email is already verified", sanitizeUser(user));
  }

  if (!user.emailVerificationOtp || !user.emailVerificationExpires) {
    user.emailVerificationOtp = undefined;
    user.emailVerificationExpires = undefined;
    user.emailVerificationAttempts = 0;
    await user.save();
    return apiResponse(res, 400, "There is no active OTP to verify.");
  }

  if (user.emailVerificationExpires.getTime() <= Date.now()) {
    user.emailVerificationOtp = undefined;
    user.emailVerificationExpires = undefined;
    user.emailVerificationAttempts = 0;
    user.emailVerificationResendAllowed = true;
    await user.save();
    return apiResponse(res, 400, "OTP has expired. You can now request a new verification OTP.");
  }

  if (user.emailVerificationAttempts >= MAX_EMAIL_OTP_ATTEMPTS) {
    return apiResponse(res, 429, "Too many incorrect OTP attempts. Request a new verification OTP.");
  }

  if (!isEmailOtpValid(otp, user.emailVerificationOtp)) {
    user.emailVerificationAttempts += 1;
    await user.save();
    return apiResponse(
      res,
      user.emailVerificationAttempts >= MAX_EMAIL_OTP_ATTEMPTS ? 429 : 400,
      "Invalid OTP",
    );
  }

  user.isActive = true;
  user.isVerified = true;
  user.emailVerificationResendAllowed = false;
  user.emailVerificationOtp = undefined;
  user.emailVerificationExpires = undefined;
  user.emailVerificationAttempts = 0;
  await user.save();

  return apiResponse(res, 200, "Email verified successfully", sanitizeUser(user));
});

// POST /api/auth/resend-verification-otp
exports.resendVerificationOtpController = asyncHandler(async (req, res) => {
  const { email } = req.body;

  if (!email) {
    return apiResponse(res, 400, "Email is required");
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select(
    "+emailVerificationResendAllowed",
  );

  if (!user) {
    return apiResponse(res, 200, "If the account exists and is eligible, a new OTP has been sent.");
  }

  if (user.isVerified) {
    return apiResponse(res, 409, "Email is already verified.");
  }

  if (!user.emailVerificationResendAllowed) {
    return apiResponse(res, 409, "Verify with the expired OTP before requesting a new OTP.");
  }

  const { otp, otpHash, expiresAt } = createEmailOtp();
  const updatedUser = await User.findOneAndUpdate(
    {
      _id: user._id,
      isVerified: false,
      emailVerificationResendAllowed: true,
    },
    {
      $set: {
        emailVerificationOtp: otpHash,
        emailVerificationExpires: expiresAt,
        emailVerificationAttempts: 0,
        emailVerificationResendAllowed: false,
      },
    },
    { new: true },
  );

  if (!updatedUser) {
    return apiResponse(res, 409, "OTP resend is no longer available.");
  }

  await sendVerificationOtp(updatedUser, otp);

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

  return apiResponse(res, 200, "Logged in successfully", sanitizeUser(user));
});

// GET /api/auth/me
// exports.meController = asyncHandler(async (req, res) => {
//   const userId = req.session?.user?.id;
//   if (!userId) {
//     return apiResponse(res, 401, "Unauthorized");
//   }

//   const user = await User.findById(userId);
//   if (!user) {
//     return apiResponse(res, 404, "User not found");
//   }

//   return apiResponse(res, 200, "User fetched successfully", sanitizeUser(user));
// });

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
