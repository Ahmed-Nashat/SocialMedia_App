import { Router, type Request } from "express";
import {
  authMiddleware,
  fileTypes,
  multerMemory,
  processFiles,
  respopnseFormatter,
  validator,
} from "../../common/index.js";
import { chatService } from "./chat.service.js";
import type { HUser } from "../../database/index.js";
import { getOVOSchema, createGroupSchema, getGroupSchema } from "./index.js";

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

chatRouter.get(
  "/group",
  authMiddleware,
  respopnseFormatter(async (req: Request) => ({
    status: 200,
    data: await chatService.listGroups(req.user as HUser),
  })),
);

chatRouter.post(
  "/group",
  authMiddleware,
  multerMemory({
    fileType: fileTypes.images!,
  }).single("image"),
  processFiles({
    fileType: fileTypes.images!,
  }),
  validator(createGroupSchema),
  respopnseFormatter(async (req: Request) => {
    const data = await chatService.createGroup({
      user: req.user as HUser,
      body: {
        groupName: req.validate.body.groupName,
        participants: req.validate.body.participants,
      },
      file: req.validate.file,
    });
    return {
      status: 200,
      data,
      msg: "Group created",
    };
  }),
);

chatRouter.post(
  "/group/:groupId",
  authMiddleware,
  validator(getGroupSchema),
  respopnseFormatter(async (req: Request) => {
    const data = await chatService.getGroup({
      user: req.user as HUser,
      groupId: req.validate.params.groupId,
      query: {
        page: req.validate.query.page,
        limit: req.validate.query.limit,
      },
    });
    return {
      status: 200,
      data,
      msg: "Group fetched",
    };
  }),
);
