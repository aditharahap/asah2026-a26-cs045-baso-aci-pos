import { askChatbot } from "../services/chatService.js";

// POST /api/v1/ai/chat
export async function chat(req, res, next) {
  try {
    res.json({ success: true, data: await askChatbot(req.body.pertanyaan) });
  } catch (error) {
    next(error);
  }
}
