// backend/routes/conversationRoutes.js
import express from "express";
import asyncHandler from "express-async-handler";
import mongoose from "mongoose";
import Conversation from "../models/Conversation.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// GET all conversations for logged-in user
router.get(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.max(5, Math.min(100, Number(req.query.limit) || 50));
    const skip = (page - 1) * limit;

    // Normalize user identifier from token (supports id, _id, email)
    const userIdValue = req.user?.id ?? req.user?._id ?? req.user?.email ?? null;

    let match;
    if (userIdValue) {
      const or = [{ userId: String(userIdValue) }];
      // Only push userRef if it's a valid ObjectId
      if (mongoose.Types.ObjectId.isValid(String(userIdValue))) {
        or.push({ userRef: new mongoose.Types.ObjectId(String(userIdValue)) });
      }
      match = { $or: or };
    } else {
      match = { userId: "guest" };
    }

    const [items, total] = await Promise.all([
      Conversation.find(match)
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .select("_id title userId updatedAt createdAt messages")
        .lean(),
      Conversation.countDocuments(match),
    ]);

    res.json({
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
      items,
    });
  })
);

// GET single conversation
router.get(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const conv = await Conversation.findById(req.params.id).lean();
    if (!conv) return res.status(404).json({ error: "Conversation not found" });

    const userIdValue = String(req.user?.id ?? req.user?._id ?? req.user?.email ?? "");
    const ownerMatches =
      String(conv.userId) === userIdValue ||
      String(conv.userRef) === userIdValue ||
      req.user?.isAdmin;

    if (!ownerMatches) {
      return res.status(403).json({ error: "Access denied" });
    }
    res.json(conv);
  })
);

// POST create conversation (optional - used by frontend when creating a "New" conv)
router.post(
  "/",
  protect,
  asyncHandler(async (req, res) => {
    const title = req.body.title || "New conversation";
    const userIdValue = String(req.user?.id ?? req.user?._id ?? req.user?.email ?? "guest");
    const doc = { userId: userIdValue, title };
    if (req.user?.id && mongoose.Types.ObjectId.isValid(String(req.user.id))) {
      doc.userRef = new mongoose.Types.ObjectId(String(req.user.id));
    }
    const conv = await Conversation.create(doc);
    res.status(201).json({ ...conv.toObject(), _id: conv._id });
  })
);

// PUT rename conversation
router.put(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const { title } = req.body;
    if (!title || typeof title !== "string") {
      return res.status(400).json({ error: "Invalid title" });
    }
    const conv = await Conversation.findById(req.params.id);
    if (!conv) return res.status(404).json({ error: "Conversation not found" });

    const userIdValue = String(req.user?.id ?? req.user?._id ?? req.user?.email ?? "");
    const ownerMatches =
      String(conv.userId) === userIdValue ||
      String(conv.userRef) === userIdValue ||
      req.user?.isAdmin;

    if (!ownerMatches) {
      return res.status(403).json({ error: "Access denied" });
    }

    conv.title = title;
    conv.updatedAt = new Date();
    await conv.save();

    res.json({ message: "Conversation renamed", _id: conv._id, title: conv.title, updatedAt: conv.updatedAt });
  })
);

// DELETE conversation
router.delete(
  "/:id",
  protect,
  asyncHandler(async (req, res) => {
    const conv = await Conversation.findById(req.params.id);
    if (!conv) return res.status(404).json({ error: "Conversation not found" });

    const userIdValue = String(req.user?.id ?? req.user?._id ?? req.user?.email ?? "");
    const ownerMatches =
      String(conv.userId) === userIdValue ||
      String(conv.userRef) === userIdValue ||
      req.user?.isAdmin;

    if (!ownerMatches) {
      return res.status(403).json({ error: "Access denied" });
    }

    await conv.deleteOne();
    res.status(204).send();
  })
);

export default router;
