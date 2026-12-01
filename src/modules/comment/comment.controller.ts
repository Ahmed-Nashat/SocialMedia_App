import { Router, type Request } from "express";
import { commentService } from "./comment.service.js";
import {
  authMiddleware,
  fileTypes,
  multerLocal,
  multerMemory,
  processFiles,
  respopnseFormatter,
  validator,
} from "../../common/index.js";
import type { HUser } from "../../database/index.js";
import {
  createCommentSchema,
  createReplySchema,
  deleteCommentSchema,
  getCommentSchema,
} from "./index.js";

export const commentRouter = Router();

commentRouter.get(
  "/comments/:postId",
  authMiddleware,
  validator(getCommentSchema),
  respopnseFormatter(async (req: Request) => {
    const comments = await commentService.listComments({
      user: req.user as HUser,
      postId: req.validate.params.postId,
      query: req.validate.query,
    });
    return {
      msg: "Comments retrieved",
      data: comments,
      status: 200,
    };
  }),
);

commentRouter.get(
  "/:postId/:commentId/reply",
  authMiddleware,
  multerMemory({ fileType: fileTypes.images! }).array("attachments"),
  processFiles({ fileType: fileTypes.images!, customPath: "comments" }),
  validator(createReplySchema),
  respopnseFormatter(async (req: Request) => {
    const comments = await commentService.createReply({
      user: req.user as HUser,
      params: req.validate.params,
      data: req.validate.body,
      files: req.validate.files,
    });
    return {
      msg: "Comments retrieved",
      data: comments,
      status: 200,
    };
  }),
);

commentRouter.post(
  "/:postId",
  authMiddleware,
  multerMemory({ fileType: fileTypes.images! }).array("attachments"),
  processFiles({ fileType: fileTypes.images!, customPath: "comments" }),
  validator(createCommentSchema),
  respopnseFormatter(async (req: Request) => {
    const comment = await commentService.createComment({
      user: req.user as HUser,
      postId: req.validate.params.postId,
      data: req.validate.body,
      files: req.validate.files,
    });
    return {
      msg: "comment created",
      data: comment,
      status: 201,
    };
  }),
);

commentRouter.delete(
  "/:postId/:commentId",
  authMiddleware,
  validator(deleteCommentSchema),
  respopnseFormatter(async (req: Request) => {
    await commentService.deleteComment({
      user: req.user as HUser,
      params: req.validate.params,
    });
    return {
      msg: "Comment deleted",
      status: 200,
    };
  }),
);
