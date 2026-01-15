import express from "express";
import asyncHandler from "express-async-handler";
import Activity from "../models/Activity.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/user/:id", protect, asyncHandler(async (req, res) => {
  const { id } = req.params;
  const page = parseInt(req.query.page || "1", 10);
  const limit = parseInt(req.query.limit || "12", 10);
  const filter = req.query.filter || "7d";

  const skip = (page - 1) * limit;
  const match = { user: id };
  if (filter === "1d") match.createdAt = { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) };
  if (filter === "7d") match.createdAt = { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) };

  const [items, total] = await Promise.all([
    Activity.find(match).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Activity.countDocuments(match),
  ]);

  res.json({ items, total, page, pageSize: limit });
}));

export default router;
