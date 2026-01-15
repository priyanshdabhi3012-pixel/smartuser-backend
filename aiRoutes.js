// backend/routes/aiRoutes.js
import express from "express";
import { generateResponse } from "../controllers/aiController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// POST /api/ai/generate
router.post("/generate", protect, async (req, res) => {
  return generateResponse(req, res);
});

export default router;
