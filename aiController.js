// backend/controllers/aiController.js
import OpenAI from "openai";
import mongoose from "mongoose";
import Conversation from "../models/Conversation.js";

export const generateResponse = async (req, res) => {
  try {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      console.error("OPENAI_API_KEY is missing.");
      return res.status(500).json({ error: "Server missing OpenAI API key." });
    }

    const client = new OpenAI({ apiKey });
    const { prompt, persona, conversationId } = req.body || {};

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return res.status(400).json({ error: "Missing prompt" });
    }

    // Inject current date/time for context
    const now = new Date();
    const iso = now.toISOString();
    const localTime = now.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
    const dateHint = `Current date/time: ${localTime} (ISO: ${iso}). Use this for context.`;

    // Build messages for model
    const messages = [
      { role: "system", content: dateHint },
      ...(persona ? [{ role: "system", content: `Persona: ${persona}` }] : []),
      { role: "user", content: prompt },
    ];

    const completion = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      messages,
      temperature: Number(process.env.OPENAI_TEMPERATURE ?? 0.8),
      max_tokens: Number(process.env.OPENAI_MAX_TOKENS ?? 700),
    });

    const output =
      completion?.choices?.[0]?.message?.content?.trim() ||
      "No response from AI.";

    // -------------------------
    // SAVE conversation (FIXED)
    // -------------------------
    // Use the same user id shape produced by auth middleware.
    // Auth middleware sets `req.user = decoded` where decoded has `id` (not `_id`).
    const userIdString = String(req.user?.id ?? req.user?._id ?? req.user?.email ?? "guest");

    // If req.user.id is a valid ObjectId, use it for userRef
    const userObjectId =
      (req.user?.id && mongoose.Types.ObjectId.isValid(String(req.user.id)))
        ? String(req.user.id)
        : null;

    let conversation = null;

    // Try append to existing conversation
    if (conversationId) {
      try {
        conversation = await Conversation.findById(conversationId);
      } catch {
        conversation = null;
      }

      if (conversation) {
        conversation.messages.push({ role: "user", text: prompt });
        conversation.messages.push({ role: "assistant", text: output });
        conversation.updatedAt = new Date();
        await conversation.save();
      }
    }

    // Create new if none found
    if (!conversation) {
      const doc = {
        userId: userIdString,
        messages: [
          { role: "user", text: prompt },
          { role: "assistant", text: output },
        ],
      };
      if (userObjectId) {
        // IMPORTANT: instantiate ObjectId with `new`
        doc.userRef = new mongoose.Types.ObjectId(userObjectId);
      }
      conversation = await Conversation.create(doc);
    }

    res.json({
      output,
      conversationId: String(conversation._id),
      serverTime: { iso, localTime },
    });
  } catch (err) {
    console.error("AI controller error:", err);
    res
      .status(500)
      .json({ error: err.message || "AI generation failed on server." });
  }
};
