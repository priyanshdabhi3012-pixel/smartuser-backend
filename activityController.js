// backend/controllers/activityController.js
import asyncHandler from "express-async-handler";
import Activity from "../models/Activity.js";

// POST /api/activity
// Log new activity
export const logActivity = asyncHandler(async (req, res) => {
  const { action, meta } = req.body;
  if (!action) {
    res.status(400);
    throw new Error("Action is required");
  }
  const activity = await Activity.create({
    user: req.user?._id,
    action,
    meta: meta || {},
  });
  res.status(201).json(activity);
});

// GET /api/activity/all (admin only)
export const getAllActivities = asyncHandler(async (req, res) => {
  const activities = await Activity.find()
    .populate("user", "name email")
    .sort({ createdAt: -1 });
  res.json(activities);
});
