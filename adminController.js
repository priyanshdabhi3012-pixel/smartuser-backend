// backend/controllers/adminController.js
import asyncHandler from "express-async-handler";
import User from "../models/User.js";
import Conversation from "../models/Conversation.js";
import mongoose from "mongoose";

/**
 * @desc Get basic admin stats
 * @route GET /api/admin/stats
 * @access Admin
 */
export const getAdminStats = asyncHandler(async (req, res) => {
  const totalUsers = await User.countDocuments();
  const totalChats = await Conversation.countDocuments();
  res.json({ totalUsers, totalChats, activeModels: 1 });
});

/**
 * @desc Get all users
 * @route GET /api/admin/users
 * @access Admin
 */
export const getAllUsers = asyncHandler(async (req, res) => {
  const users = await User.find()
    .sort({ createdAt: -1 })
    .select("name email isAdmin createdAt")
    .lean();
  res.json({ items: users });
});

/**
 * @desc Get single user by ID
 * @route GET /api/admin/users/:id
 * @access Admin
 */
export const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select("-password");
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }
  res.json(user);
});

/**
 * @desc Toggle admin role
 * @route PUT /api/admin/users/:id/admin
 * @access Admin
 */
export const toggleAdmin = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }

  user.isAdmin = !user.isAdmin;
  await user.save();

  res.json({
    message: `User ${user.isAdmin ? "granted" : "revoked"} admin rights.`,
    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      isAdmin: user.isAdmin,
    },
  });
});

/**
 * @desc Delete a user
 * @route DELETE /api/admin/users/:id
 * @access Admin
 */
export const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }
  await user.deleteOne();
  res.json({ message: "User deleted successfully" });
});

/**
 * @desc Get all conversations of a user
 * @route GET /api/admin/users/:userId/conversations
 * @access Admin
 */
export const getUserConversations = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.max(5, Math.min(100, Number(req.query.limit) || 10));
  const skip = (page - 1) * limit;

  const match = {};
  if (mongoose.Types.ObjectId.isValid(userId)) {
    match.$or = [{ userRef: userId }, { userId }];
  } else {
    match.userId = userId;
  }

  const [items, total] = await Promise.all([
    Conversation.find(match)
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .select("userId messages createdAt updatedAt")
      .lean(),
    Conversation.countDocuments(match),
  ]);

  res.json({ userId, page, limit, total, items });
});
