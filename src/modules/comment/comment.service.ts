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
import {
  notificationRepo,
  type NotificationRepo,
} from "../../common/repo/notification.repo.js";

class CommentService {
  private readonly notificationService: NotificationService;
  private readonly notificationRepo: NotificationRepo;
  private readonly commentRepo: CommentRepo;
  private readonly s3Service: S3Service;
  private readonly postRepo: PostRepo;
  private readonly userRepo: UserRepo;
  private exceptions = exceptions;
  constructor() {
    this.notificationService = notificationService;
    this.notificationRepo = notificationRepo;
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

  async saveFCMs(objectTages: Types.ObjectId[]) {
    const mentions: string[] = [];
    const FCMTokens: string[] = [];
    if (objectTages?.length) {
      const accounts = await this.userRepo.findMany({
        filter: {
          _id: {
            $in: objectTages,
          },
        },
      });
      if (accounts.length !== objectTages.length)
        throw new this.exceptions.NotFoundException(
          "Fail to find some or all tagged accuont",
        );
      for (const tag of objectTages) {
        mentions.push(tag.toString());
        const fcms = await this.notificationService.getFCMs({
          userId: tag.toString(),
        });
        if (fcms.length) FCMTokens.push(...fcms);
      }
    }
    return FCMTokens;
  }

  async createNotification({
    senderId,
    recipientId,
    postId,
    commentId,
    type,
  }: {
    senderId: Types.ObjectId;
    recipientId: Types.ObjectId;
    postId: Types.ObjectId;
    commentId: Types.ObjectId;
    type: enums.notificationType;
  }) {
    if (recipientId.equals(senderId)) return;
    return await this.notificationRepo.create({
      data: {
        senderId,
        recipientId,
        postId,
        commentId,
        type,
      },
    });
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
    const objectTages = (tags ?? []).map((tag) => new Types.ObjectId(tag));
    const post = await this.postRepo.findOne({
      filter: {
        $and: [
          { _id: new Types.ObjectId(postId) },
          { $or: getPostFilter(user) },
        ],
      },
    });
    if (!post) throw new this.exceptions.NotFoundException("Post not found");

    const FCMTokens = await this.saveFCMs(objectTages ?? []);

    const folderId = post.folderId;
    let attachments: string[] = [];
    if (files.length) {
      attachments = await this.s3Service.uploadAssets({
        folder: `post/${folderId}/comments`,
        files,
        storage: enums.storageEnum.memory,
      });
    }

    const comment = await this.commentRepo.create({
      data: {
        ...(content ? { content } : {}),
        ...(files.length > 0 ? { attachments } : {}),
        createdBy: user._id,
        postId,
        ...(tags && tags.length > 0 ? { tags } : {}),
      },
    });
    if (!comment) {
      if (attachments.length > 0) {
        await this.s3Service.deleteAssets({ keys: attachments });
      }
      throw new this.exceptions.ServerException("Comment creation failed");
    }
    await this.createNotification({
      senderId: user._id,
      recipientId: new Types.ObjectId(post.createdBy.toString()),
      commentId: comment._id,
      postId: new Types.ObjectId(postId),
      type: enums.notificationType.comment,
    });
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
    const objectTages = (tags ?? []).map((tag) => new Types.ObjectId(tag));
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

    const FCMTokens = await this.saveFCMs(objectTages ?? []);

    // create folder for the reply's attachments
    const folderId = post.folderId;
    const replyFolderName = `post/${folderId}/comments/${commentId}/reply`;
    let attachments: string[] = [];
    if (files.length) {
      attachments = await this.s3Service.uploadAssets({
        folder: replyFolderName,
        files,
        storage: enums.storageEnum.memory,
      });
    }

    const reply = await this.commentRepo.create({
      data: {
        // add content if exists
        ...(content ? { content } : {}),
        // add attachemts if exists
        ...(files.length > 0 ? { attachments } : {}),
        createdBy: user._id,
        commentId,
        postId,
        ...(tags && tags.length > 0 ? { tags } : {}),
      },
    });
    if (!reply) {
      if (attachments.length > 0) {
        await this.s3Service.deleteAssets({ keys: attachments });
      }
      throw new this.exceptions.ServerException("Reply creation failed");
    }
    await this.createNotification({
      senderId: user._id,
      recipientId: new Types.ObjectId(comment.createdBy.toString()),
      commentId: reply._id,
      postId: new Types.ObjectId(postId),
      type: enums.notificationType.reply,
    });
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

    const [comments, replies] = await Promise.all([
      this.commentRepo.paggination({
        filter: { postId, commentId: null },
        limit,
        page,
        options: {
          sort: { createdAt: -1, _id: -1 },
          populate: {
            path: "createdBy",
            select: "firstName lastName userName image",
          },
        },
      }),
      this.commentRepo.findRepliesForPost({ postId: new Types.ObjectId(postId) }),
    ]);

    const children = new Map<
      string,
      Array<{ _id: Types.ObjectId; replies: unknown[] }>
    >();
    for (const reply of replies) {
      if (!reply.commentId) continue;
      const parentId = reply.commentId.toString();
      const siblings = children.get(parentId) ?? [];
      siblings.push({ ...reply.toObject(), replies: [] });
      children.set(parentId, siblings);
    }
    for (const siblings of children.values()) {
      for (const reply of siblings) {
        reply.replies = children.get(reply._id.toString()) ?? [];
      }
    }

    return {
      ...comments,
      data: comments.data.map((comment) => ({
        ...comment.toObject(),
        replies: children.get(comment._id.toString()) ?? [],
      })),
    };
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
    if (!comment || comment.postId?.toString() !== postId.toString())
      throw new this.exceptions.NotFoundException("Comment not found");
    if (
      ![comment.createdBy.toString(), post.createdBy.toString()].includes(
        user._id.toString(),
      )
    ) {
      throw new this.exceptions.UnauthorizedException("Unauthorized access");
    }
    const replies = await this.commentRepo.findDescendants({ id: comment._id });
    const replyIds = replies.map((reply) => reply._id);
    const deletedComment = await this.commentRepo.findOneAndDelete({
      filter: {
        _id: comment._id,
        force: true,
      },
    });
    if (!deletedComment)
      throw new this.exceptions.NotFoundException("Comment not found");
    if (replyIds.length) {
      await this.commentRepo.deleteMany({
        filter: { _id: { $in: replyIds }, force: true },
      });
    }
    await this.notificationRepo.deleteMany({
      filter: { commentId: { $in: [comment._id, ...replyIds] } },
    });
    const attachmentKeys = [
      ...(comment.attachments ?? []),
      ...replies.flatMap((reply) => reply.attachments ?? []),
    ];
    for (let index = 0; index < attachmentKeys.length; index += 1000) {
      await this.s3Service.deleteAssets({
        keys: attachmentKeys.slice(index, index + 1000),
      });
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
    const { content, tags, removeOldAttachments } = data;
    const objectTages = (tags ?? []).map((tag) => new Types.ObjectId(tag));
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
    const FCMTokens = await this.saveFCMs(objectTages ?? []);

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
    const finalAttachments =
      removeOldAttachments == "true"
        ? attachments
        : // keep the old and add new
          [...oldAttachments, ...attachments];
    if (!(content ?? comment.content) && !finalAttachments.length) {
      throw new this.exceptions.BadRequestException("Comment can not be empty");
    }
    const updatedComment = await this.commentRepo.findOneAndUpdate({
      filter: {
        _id: commentId,
        createdBy: user._id,
      },
      update: {
        $set: {
          ...(content !== undefined && { content }),
          ...(tags !== undefined && { tags: objectTages }),
          attachments: finalAttachments,
        },
      },
    });
    if (!updatedComment) {
      if (attachments.length > 0) {
        await this.s3Service.deleteAssets({ keys: attachments });
      }
      throw new this.exceptions.ServerException("Comment creation failed");
    }
    if (removeOldAttachments == "true") {
      if (oldAttachments && oldAttachments?.length > 0) {
        await this.s3Service.deleteAssets({
          keys: oldAttachments,
        });
      }
    }
    // send notification to the taged users
    await this.sendNotification(FCMTokens, user, "comment");
    return updatedComment;
  }
}

export const commentService = new CommentService();
