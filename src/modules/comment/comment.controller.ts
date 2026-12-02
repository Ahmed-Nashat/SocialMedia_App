import { Router, type Request } from "express";
import { commentService } from "./comment.service.js";
import {
  authMiddleware,
  commentRepo,
  fileTypes,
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
  updateCommentSchema,
} from "./comment.validation.js";

export const commentRouter = Router({ mergeParams: true });

commentRouter.get(
  "/comments",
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

commentRouter.patch(
  "/update/:commentId",
  authMiddleware,
  multerMemory({ fileType: fileTypes.images! }).array("attachments"),
  processFiles({ fileType: fileTypes.images!, customPath: "comments" }),
  validator(updateCommentSchema),
  respopnseFormatter(async (req: Request) => {
    const comment = await commentService.updateComment({
      user: req.user as HUser,
      params: req.validate.params,
      data: req.validate.body,
      files: req.validate.files,
    });
    return {
      msg: "Comment updated",
      data: comment,
      status: 200,
    };
  }),
);

commentRouter.post(
  "/:commentId/reply",
  authMiddleware,
  multerMemory({ fileType: fileTypes.images! }).array("attachments"),
  processFiles({ fileType: fileTypes.images!, customPath: "comments" }),
  validator(createReplySchema),
  respopnseFormatter(async (req: Request) => {
    const reply = await commentService.createReply({
      user: req.user as HUser,
      params: req.validate.params,
      data: req.validate.body,
      files: req.validate.files,
    });
    return {
      msg: "Reply created",
      data: reply,
      status: 200,
    };
  }),
);

commentRouter.delete(
  "/:commentId",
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

commentRouter.post(
  "/",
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
