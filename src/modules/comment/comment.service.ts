import { Types } from "mongoose";
import {
  enums,
  postRepo,
  userRepo,
  exceptions,
  commentRepo,
  getPostFilter,
  type IFile,
  type PostRepo,
  type UserRepo,
  type CommentRepo,
  type IComment,
} from "../../common/index.js";
import type { HUser } from "../../database/index.js";
import {
  notificationService,
  type NotificationService,
} from "../../common/services/notification.service.js";
import { s3Service, type S3Service } from "../../common/services/s3.service.js";
import type { HComment } from "../../database/models/comments.model.js";
import type {
  getCommentParamsDTO,
  getCommentQueryDTO,
  createCommentBodyDTO,
  createCommentParamsDTO,
  createReplyParamsDTO,
  createReplyBodyDTO,
  deleteCommentParamsDTO,
  updateCommentBodyDTO,
  updateCommentParamsDTO,
} from "./dto/index.js";
import { populate } from "dotenv";
import { file } from "zod";

class CommentService {
  private readonly notificationService: NotificationService;
  private readonly commentRepo: CommentRepo;
  private readonly s3Service: S3Service;
  private readonly postRepo: PostRepo;
  private readonly userRepo: UserRepo;

  private exceptions = exceptions;
  constructor() {
    this.notificationService = notificationService;
    this.commentRepo = commentRepo;
    this.s3Service = s3Service;
    this.postRepo = postRepo;
    this.userRepo = userRepo;
  }

  async sendNotification(FCMTokens: string[], user: HUser, type: string) {
    if (FCMTokens.length) {
      await this.notificationService.sendNotifications({
        tokens: FCMTokens,
        title: "New Mention",
        body: `${user.userName || user.firstName} mentioned you in his ${type}`,
      });
    }
  }

  async saveFCMs(tags: string[]) {
    const mentions: string[] = [];
    const FCMTokens: string[] = [];
    if (tags?.length) {
      const accounts = await this.userRepo.findMany({
        filter: {
          id: {
            $in: tags,
          },
        },
      });
      if (accounts.length !== tags.length)
        throw new this.exceptions.NotFoundException(
          "Fail to find some or all tagged accuont",
        );
      for (const tag of tags) {
        mentions.push(tag.toString());
        const fcms = await this.notificationService.getFCMs({
          userId: tag.toString(),
        });
        if (fcms.length) FCMTokens.push(...fcms);
      }
    }
    return FCMTokens;
  }

  async createComment({
    user,
    postId,
    data,
    files,
  }: {
    user: HUser;
    postId: createCommentParamsDTO;
    data: createCommentBodyDTO;
    files: IFile[];
  }): Promise<HComment> {
    const { content, tags } = data;
    const post = await this.postRepo.findOne({
      filter: {
        $and: [
          { _id: new Types.ObjectId(postId) },
          { $or: getPostFilter(user) },
        ],
      },
    });
    if (!post) throw new this.exceptions.NotFoundException("Post not found");

    const FCMTokens = await this.saveFCMs(tags ?? []);

    const folderId = post.folderId;
    let attachments: string[] = [];
    if (files.length) {
      attachments = await this.s3Service.uploadAssets({
        folder: `post/${folderId}/comments`,
        files,
        storage: enums.storageEnum.memory,
      });
    }

    const comment = this.commentRepo.create({
      data: {
        ...(content ? { content } : {}),
        ...(files.length > 0 ? { attachments } : {}),
        createdBy: user._id,
        postId,
      },
    });
    if (!comment) {
      if (attachments.length > 0) {
        await this.s3Service.deleteAssets({ keys: attachments });
      }
      throw new this.exceptions.ServerException("Comment creation failed");
    }
    await this.sendNotification(FCMTokens, user, "comment");
    return comment;
  }

  async createReply({
    user,
    params,
    data,
    files,
  }: {
    user: HUser;
    params: createReplyParamsDTO;
    data: createReplyBodyDTO;
    files: IFile[];
  }): Promise<HComment> {
    const { content, tags } = data;
    const { commentId, postId } = params;
    const post = await this.postRepo.findOne({
      filter: {
        $and: [
          { _id: new Types.ObjectId(postId) },
          { $or: getPostFilter(user) },
        ],
      },
    });
    if (!post) throw new this.exceptions.NotFoundException("Post not found");
    const comment = await this.commentRepo.findOne({
      filter: {
        _id: new Types.ObjectId(commentId),
        postId: postId,
      },
    });
    if (!comment)
      throw new this.exceptions.NotFoundException(
        "Comment not found or it does't belong to this post",
      );

    const FCMTokens = await this.saveFCMs(tags ?? []);

    // create folder for the reply's attachments
    const folderId = post.folderId;
    const replyFolderName = `post/${folderId}/comments${commentId}/reply`;
    let attachments: string[] = [];
    if (files.length) {
      attachments = await this.s3Service.uploadAssets({
        folder: replyFolderName,
        files,
        storage: enums.storageEnum.memory,
      });
    }

    const reply = this.commentRepo.create({
      data: {
        // add content if exists
        ...(content ? { content } : {}),
        // add attachemts if exists
        ...(files.length > 0 ? { attachments } : {}),
        createdBy: user._id,
        commentId,
        postId,
      },
    });
    if (!reply) {
      if (attachments.length > 0) {
        await this.s3Service.deleteAssets({ keys: attachments });
      }
      throw new this.exceptions.ServerException("Reply creation failed");
    }
    await this.sendNotification(FCMTokens, user, "reply");
    return reply;
  }

  async listComments({
    user,
    postId,
    query,
  }: {
    user: HUser;
    postId: getCommentParamsDTO;
    query: getCommentQueryDTO;
  }) {
    const { limit, page } = query;
    const post = await this.postRepo.findOne({
      filter: {
        $and: [
          { _id: new Types.ObjectId(postId) },
          { $or: getPostFilter(user) },
        ],
      },
    });
    if (!post) throw new this.exceptions.NotFoundException("Post not found");

    return await this.commentRepo.paggination({
      filter: {
        postId,
      },
      limit,
      page,
      options: {
        populate: [
          {
            path: "createdBy",
            select: {
              firstName: 1,
              lastName: 1,
              email: 1,
              image: 1,
            },
          },
          {
            path: "replies",
            select: {
              firstName: 1,
              lastName: 1,
              email: 1,
            },
            populate: {
              path: "replies",
              select: {
                firstName: 1,
                lastName: 1,
                email: 1,
              },
            },
          },
        ],
      },
    });
  }

  async deleteComment({
    user,
    params,
  }: {
    user: HUser;
    params: deleteCommentParamsDTO;
  }) {
    const { commentId, postId } = params;
    const post = await this.postRepo.findOne({
      filter: {
        $and: [
          { _id: new Types.ObjectId(postId) },
          { $or: getPostFilter(user) },
        ],
      },
    });
    if (!post) throw new this.exceptions.NotFoundException("Post not found");
    const comment = await this.commentRepo.findById({
      id: new Types.ObjectId(commentId),
    });
    if (!comment)
      throw new this.exceptions.NotFoundException("Comment not found");
    if (
      ![comment.createdBy.toString(), post.createdBy.toString()].includes(
        user._id.toString(),
      )
    ) {
      throw new this.exceptions.UnauthorizedException("Unauthorized access");
    }
    await this.commentRepo.deleteOne({
      filter: {
        _id: comment._id,
        force: true,
      },
    });
    if (comment.attachments?.length! > 0) {
      // delete comments attachments
      await this.s3Service.deleteAssets({ keys: comment?.attachments! });
    }

    const replies = await this.commentRepo.findMany({
      filter: {
        commentId: comment._id,
      },
    });
    await this.commentRepo.deleteMany({
      filter: {
        commentId: comment._id,
        force: true,
      },
    });
    if (replies.length > 0) {
      const repliesAttchments: string[] = [];
      for (const reply of replies) {
        if (reply.attachments?.length! > 0) {
          repliesAttchments.push(...reply?.attachments!);
        }
      }
      if (repliesAttchments.length! > 0) {
        // delete replies attachments
        await this.s3Service.deleteAssets({ keys: repliesAttchments! });
      }
    }
  }

  async updateComment({
    user,
    params,
    data,
    files,
  }: {
    user: HUser;
    params: updateCommentParamsDTO;
    data: updateCommentBodyDTO;
    files?: IFile[];
  }): Promise<IComment> {
    const { content, tags } = data;
    const { commentId, postId } = params;
    const comment = await this.commentRepo.findOne({
      filter: {
        _id: new Types.ObjectId(commentId),
        postId: new Types.ObjectId(postId),
        createdBy: user._id,
      },
    });
    if (!comment)
      throw new this.exceptions.NotFoundException(
        "Comment not found or you are not the owner of this comment",
      );

    const post = await this.postRepo.findOne({
      filter: {
        $and: [{ _id: postId }, { $or: getPostFilter(user) }],
      },
    });
    if (!post) throw new this.exceptions.NotFoundException("Post not found ");

    // check is taged user exists if exists save thier fcms
    const FCMTokens = await this.saveFCMs(tags ?? []);

    const folderId = post?.folderId;
    let attachments: string[] = [];
    if (files && files.length > 0) {
      attachments = await this.s3Service.uploadAssets({
        folder: `post/${folderId}/comments`,
        files,
        storage: enums.storageEnum.memory,
      });
    }

    const oldAttachments = comment.attachments ?? [];
    const updatedComment = await this.commentRepo.findOneAndUpdate({
      filter: {
        _id: commentId,
        createdBy: user._id,
      },
      update: {
        $set: {
          ...(content !== undefined && { content }),
          ...(attachments.length > 0 && {
            attachments: [...(comment.attachments ?? []), ...attachments],
          }),
        },
        $pull: {
          attachments: { $in: oldAttachments ?? [] },
        },
      },
    });
    if (!updatedComment) {
      if (attachments.length > 0) {
        await this.s3Service.deleteAssets({ keys: attachments });
      }
      throw new this.exceptions.ServerException("Comment creation failed");
    }
    if (oldAttachments && oldAttachments?.length > 0) {
      await this.s3Service.deleteAssets({
        keys: oldAttachments,
      });
    }
    [];
    // send notification to the taged users
    await this.sendNotification(FCMTokens, user, "comment");
    return updatedComment;
  }
}

export const commentService = new CommentService();
