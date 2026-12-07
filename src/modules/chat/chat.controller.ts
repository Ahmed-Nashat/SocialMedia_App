import { Router, type Request } from "express";
import {
  authMiddleware,
  respopnseFormatter,
  validator,
} from "../../common/index.js";
import { chatService } from "./chat.service.js";
import type { HUser } from "../../database/index.js";
import { getOVOSchema } from "./chat.validation.js";

export const chatRouter = Router();

chatRouter.get(
  "/",
  authMiddleware,
  validator(getOVOSchema),
  respopnseFormatter(async (req: Request) => {
    const data = await chatService.ovoChat({
      user: req.user as HUser,
      query: {
        page: req.validate.query.page,
        limit: req.validate.query.limit,
        friendId: req.validate.query.friendId,
      },
    });
    return {
      status: 200,
      data,
    };
  }),
);
