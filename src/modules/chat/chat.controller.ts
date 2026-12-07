import { Router, type Request } from "express";
import { authMiddleware, respopnseFormatter } from "../../common/index.js";
import { chatService } from "./chat.service.js";
import type { HUser } from "../../database/index.js";

export const chatRouter = Router();

chatRouter.get(
  "/",
  authMiddleware,
  respopnseFormatter(async (req: Request) => {
    const data = await chatService.ovoChat({
      user: req.user as HUser,
      query: {
        page: Number(req.query.page),
        limit: Number(req.query.limit),
        friendId: req.query.friendId as string,
      },
    });
    return {
      status: 200,
      data,
    };
  }),
);
