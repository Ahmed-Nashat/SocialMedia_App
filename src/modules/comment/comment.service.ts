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
} from "./dto/index.js";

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
    if (FCMTokens.length) {
      await this.notificationService.sendNotifications({
        tokens: FCMTokens,
        title: "New Mention",
        body: `${user.userName || user.firstName} mentioned you in his Comment`,
      });
    }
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
    const comment = await this.commentRepo.findById({
      id: new Types.ObjectId(commentId),
    });
    if (!comment)
      throw new this.exceptions.NotFoundException("Comment not found");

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

    const folderId = post.folderId;
    let attachments: string[] = [];
    if (files.length) {
      attachments = await this.s3Service.uploadAssets({
        folder: `post/${folderId}/comments${commentId}/reply`,
        files,
        storage: enums.storageEnum.memory,
      });
    }

    const reply = this.commentRepo.create({
      data: {
        ...(content ? { content } : {}),
        ...(files.length > 0 ? { attachments } : {}),
        createdBy: user._id,
        commentId,
      },
    });
    if (!reply) {
      if (attachments.length > 0) {
        await this.s3Service.deleteAssets({ keys: attachments });
      }
      throw new this.exceptions.ServerException("Reply creation failed");
    }
    if (FCMTokens.length) {
      await this.notificationService.sendNotifications({
        tokens: FCMTokens,
        title: "New Mention",
        body: `${user.userName || user.firstName} mentioned you in his Reply`,
      });
    }
    return comment;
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
}

export const commentService = new CommentService();
