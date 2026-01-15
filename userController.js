import asyncHandler from "express-async-handler";
import User from "../models/User.js";
import generateToken from "../utils/generateToken.js";
import bcrypt from "bcryptjs";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { sendEmail } from "../utils/email.js";

// ---------------------- REGISTER ----------------------
export const registerUser = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  // Basic presence check
  if (!name || !email || !password) {
    res.status(400);
    throw new Error("Please include all fields");
  }

  // Normalize email
  const normalizedEmail = String(email).trim().toLowerCase();

  // ===== Validation Logic =====
  // Allow only Gmail addresses (e.g., example@gmail.com)
  const emailRegex = /^[a-zA-Z0-9._%+-]+@gmail\.com$/;

  // Password: At least 8 chars, one uppercase, one lowercase, one number, one special char
  const passwordRegex =
    /^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

  if (!emailRegex.test(normalizedEmail)) {
    res.status(400);
    throw new Error(
      "Invalid email. Only Gmail addresses are allowed (e.g., example@gmail.com)."
    );
  }

  if (!passwordRegex.test(password)) {
    res.status(400);
    throw new Error(
      "Password must be at least 8 characters long, include one uppercase letter, one lowercase letter, one number, and one special character."
    );
  }
  // ===== End Validation =====

  const userExists = await User.findOne({ email: normalizedEmail });
  if (userExists) {
    res.status(400);
    throw new Error("User already exists");
  }

  const user = await User.create({ name, email: normalizedEmail, password });
  if (!user) {
    res.status(400);
    throw new Error("Invalid user data");
  }

  const token = generateToken(user._id);
  res.status(201).json({
    _id: user.id,
    name: user.name,
    email: user.email,
    isAdmin: user.isAdmin,
    token: `Bearer ${token}`,
  });
});

// ---------------------- LOGIN ----------------------
export const authUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select("+password");

  if (!user || !(await bcrypt.compare(password, user.password))) {
    res.status(401);
    throw new Error("Invalid email or password");
  }

  if (user.isActive === false) {
    res.status(403);
    throw new Error("Account is deactivated. Please reactivate your account.");
  }

  const token = generateToken(user._id);
  res.json({
    _id: user.id,
    name: user.name,
    email: user.email,
    isAdmin: user.isAdmin,
    token: `Bearer ${token}`,
  });
});

// ---------------------- PROFILE ----------------------
export const getProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }
  res.json({
    _id: user.id,
    name: user.name,
    email: user.email,
    bio: user.bio,
    avatar: user.avatar,
    isAdmin: user.isAdmin,
  });
});

// ---------------------- UPDATE PROFILE ----------------------
export const updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }

  user.name = req.body.name || user.name;
  user.email = req.body.email || user.email;
  user.bio = req.body.bio || user.bio;

  const updatedUser = await user.save();
  const token = generateToken(updatedUser._id);

  res.json({
    _id: updatedUser.id,
    name: updatedUser.name,
    email: updatedUser.email,
    bio: updatedUser.bio,
    avatar: updatedUser.avatar,
    isAdmin: updatedUser.isAdmin,
    token: `Bearer ${token}`,
  });
});

// ---------------------- UPLOAD AVATAR ----------------------
export const uploadAvatar = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }

  if (!req.file) {
    res.status(400);
    throw new Error("No image uploaded");
  }

  if (user.avatar && user.avatar.startsWith("/uploads/avatars/")) {
    try {
      const oldPath = path.join(process.cwd(), "public", user.avatar);
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
    } catch (err) {
      console.warn("Failed to delete old avatar:", err.message);
    }
  }

  user.avatar = `/uploads/avatars/${req.file.filename}`;
  const updatedUser = await user.save();
  const token = generateToken(updatedUser._id);

  res.json({
    message: "Avatar updated successfully",
    avatar: updatedUser.avatar,
    token: `Bearer ${token}`,
    name: updatedUser.name,
    email: updatedUser.email,
  });
});

// ---------------------- CHANGE PASSWORD ----------------------
export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select("+password");
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }

  const isMatch = await bcrypt.compare(currentPassword, user.password);
  if (!isMatch) {
    res.status(400);
    throw new Error("Current password is incorrect");
  }

  user.password = newPassword;
  await user.save();
  res.json({ message: "Password changed successfully" });
});

// ---------------------- DEACTIVATE ACCOUNT ----------------------
export const deactivateAccount = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }
  user.isActive = false;
  await user.save();
  res.json({ message: "Account deactivated successfully" });
});

// ---------------------- DELETE ACCOUNT ----------------------
export const deleteAccount = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }

  if (user.avatar && user.avatar.startsWith("/uploads/avatars/")) {
    try {
      const filePath = path.join(process.cwd(), "public", user.avatar);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch (e) {
      console.warn("Failed to delete avatar file:", e.message);
    }
  }

  await User.deleteOne({ _id: user._id });
  res.json({ message: "Account deleted successfully" });
});

// ---------------------- FORGOT PASSWORD ----------------------
export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const normalized = String(email).trim().toLowerCase();
  const user = await User.findOne({ email: normalized });
  if (!user) {
    return res.json({ message: "If that email exists, a reset link was sent." });
  }

  const token = crypto.randomBytes(32).toString("hex");
  const hashed = crypto.createHash("sha256").update(token).digest("hex");
  user.resetPasswordToken = hashed;
  user.resetPasswordExpires = Date.now() + 60 * 60 * 1000;
  await user.save();

  const resetUrl = `${process.env.API_ORIGIN}/reset-password?token=${token}`;
  const html = `<p>Click to reset your password:</p><p><a href="${resetUrl}">${resetUrl}</a></p>`;
  await sendEmail({ to: normalized, subject: "Password Reset Request", html });

  res.json({ message: "If that email exists, a reset link was sent." });
});

// ---------------------- RESET PASSWORD ----------------------
export const resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;
  const hashed = crypto.createHash("sha256").update(token).digest("hex");
  const user = await User.findOne({
    resetPasswordToken: hashed,
    resetPasswordExpires: { $gt: Date.now() },
  }).select("+password");

  if (!user) {
    res.status(400);
    throw new Error("Invalid or expired token");
  }

  user.password = newPassword;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;
  await user.save();
  res.json({ message: "Password reset successful" });
});

// ---------------------- REACTIVATION ----------------------
export const requestReactivation = asyncHandler(async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ message: "Email required" });

  const normalized = String(email).trim().toLowerCase();
  const user = await User.findOne({ email: normalized });
  if (!user) {
    return res.json({ message: "If an account exists, a reactivation link was sent." });
  }

  const token = crypto.randomBytes(32).toString("hex");
  const hashed = crypto.createHash("sha256").update(token).digest("hex");
  user.resetPasswordToken = hashed;
  user.resetPasswordExpires = Date.now() + 60 * 60 * 1000;
  await user.save();

  const reactivateUrl = `${process.env.API_ORIGIN}/reactivate?token=${token}`;
  const html = `<p>Click the link below to reactivate your account:</p><p><a href="${reactivateUrl}">${reactivateUrl}</a></p>`;
  await sendEmail({ to: normalized, subject: "Reactivate Your Account", html });

  res.json({ message: "If an account exists, a reactivation link was sent." });
});

export const reactivateAccountWithToken = asyncHandler(async (req, res) => {
  const { token } = req.body;
  const hashed = crypto.createHash("sha256").update(token).digest("hex");
  const user = await User.findOne({
    resetPasswordToken: hashed,
    resetPasswordExpires: { $gt: Date.now() },
  });

  if (!user) {
    res.status(400);
    throw new Error("Invalid or expired token");
  }

  user.isActive = true;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;
  await user.save();

  res.json({ message: "Account reactivated successfully" });
});
