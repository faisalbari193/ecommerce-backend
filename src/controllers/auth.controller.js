const crypto = require("node:crypto");
const bcrypt = require("bcryptjs");
const User = require("../models/user.model");
const asyncHandler = require("../utils/asyncHandler");
const apiResponse = require("../utils/apiResponse");
const sendEmail = require("../helper/sendEmail");
const { sessionSecret } = require("../config/env");

const EMAIL_OTP_TTL_MS = 10 * 60 * 1000;
const MAX_EMAIL_OTP_ATTEMPTS = 5;

const createEmailOtp = () => {
  const otp = crypto.randomInt(100000, 1000000).toString();
  const otpHash = crypto.createHmac("sha256", sessionSecret).update(otp).digest("hex");

  return {
    otp,
    otpHash,
    expiresAt: new Date(Date.now() + EMAIL_OTP_TTL_MS),
  };
};

const sendVerificationOtp = (user, otp) =>
  sendEmail({
    to: user.email,
    subject: "Verify your email address",
    text: `Your email verification code is ${otp}. It expires in 10 minutes.`,
    html: `<p>Your email verification code is <strong>${otp}</strong>.</p><p>It expires in 10 minutes.</p>`,
  });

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
    isVerified: false,
    emailVerificationOtp: otpHash,
    emailVerificationExpires: expiresAt,
  });

  await sendVerificationOtp(user, otp);

  return apiResponse(res, 201, "Registration successful. Verify your email with the OTP we sent.", sanitizeUser(user));
});

// POST /api/auth/verify-email
exports.verifyEmailController = asyncHandler(async (req, res) => {
  const { email, otp } = req.body;

  if (!email || !otp) {
    return apiResponse(res, 400, "Email and OTP are required");
  }

  if (!/^\d{6}$/.test(String(otp))) {
    return apiResponse(res, 400, "OTP must be a 6-digit code");
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select(
    "+emailVerificationOtp +emailVerificationExpires +emailVerificationAttempts",
  );

  if (!user) {
    return apiResponse(res, 404, "User not found");
  }

  if (user.isVerified) {
    return apiResponse(res, 200, "Email is already verified", sanitizeUser(user));
  }

  if (
    !user.emailVerificationOtp ||
    !user.emailVerificationExpires ||
    user.emailVerificationExpires.getTime() <= Date.now()
  ) {
    user.emailVerificationOtp = undefined;
    user.emailVerificationExpires = undefined;
    user.emailVerificationAttempts = 0;
    await user.save();
    return apiResponse(res, 400, "OTP has expired. Request a new verification OTP.");
  }

  if (user.emailVerificationAttempts >= MAX_EMAIL_OTP_ATTEMPTS) {
    return apiResponse(res, 429, "Too many incorrect OTP attempts. Request a new verification OTP.");
  }

  const suppliedOtpHash = crypto
    .createHmac("sha256", sessionSecret)
    .update(String(otp))
    .digest("hex");
  const storedOtpHash = user.emailVerificationOtp;
  const isOtpValid =
    /^[a-f\d]{64}$/i.test(storedOtpHash) &&
    crypto.timingSafeEqual(Buffer.from(storedOtpHash, "hex"), Buffer.from(suppliedOtpHash, "hex"));

  if (!isOtpValid) {
    user.emailVerificationAttempts += 1;
    await user.save();
    return apiResponse(
      res,
      user.emailVerificationAttempts >= MAX_EMAIL_OTP_ATTEMPTS ? 429 : 400,
      "Invalid OTP",
    );
  }

  user.isVerified = true;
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

  const user = await User.findOne({ email: email.trim().toLowerCase() });

  if (user && !user.isVerified) {
    const { otp, otpHash, expiresAt } = createEmailOtp();
    user.emailVerificationOtp = otpHash;
    user.emailVerificationExpires = expiresAt;
    user.emailVerificationAttempts = 0;
    await user.save();
    await sendVerificationOtp(user, otp);
  }

  return apiResponse(res, 200, "If the account exists and is unverified, a new OTP has been sent.");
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

  return apiResponse(res, 200, "Logged in successfully", sanitizeUser(user));
});

// GET /api/auth/me
exports.meController = asyncHandler(async (req, res) => {
  const userId = req.session?.user?.id;
  if (!userId) {
    return apiResponse(res, 401, "Unauthorized");
  }

  const user = await User.findById(userId);
  if (!user) {
    return apiResponse(res, 404, "User not found");
  }

  return apiResponse(res, 200, "User fetched successfully", sanitizeUser(user));
});

// POST /api/auth/logout
exports.logoutController = asyncHandler(async (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return apiResponse(res, 500, "Logout failed");
    }

    res.clearCookie("sid", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });

    return apiResponse(res, 200, "Logged out successfully");
  });
});
