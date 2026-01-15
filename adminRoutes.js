// backend/routes/adminRoutes.js
import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { requireAdmin } from "../middleware/adminMiddleware.js";
import {
  getAdminStats,
  getAllUsers,
  getUserById,
  toggleAdmin,
  deleteUser,
  getUserConversations,
} from "../controllers/adminController.js";

const router = express.Router();

// Stats
router.get("/stats", protect, requireAdmin, getAdminStats);

// Users
router.get("/users", protect, requireAdmin, getAllUsers);
router.get("/users/:id", protect, requireAdmin, getUserById);
router.put("/users/:id/admin", protect, requireAdmin, toggleAdmin);
router.delete("/users/:id", protect, requireAdmin, deleteUser);

// Conversations
router.get("/users/:userId/conversations", protect, requireAdmin, getUserConversations);

export default router;
