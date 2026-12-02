import mongoose, { Types, type HydratedDocument } from "mongoose";
import type { INotification } from "../../common/interface/notifications.interface.js";
import { userModel } from "./user.model.js";
import { commentModel } from "./comments.model.js";
import { enums } from "../../common/index.js";
import { postModel } from "./post.model.js";

const notificationSchema = new mongoose.Schema<INotification>(
  {
    senderId: {
      type: Types.ObjectId,
      ref: userModel.collection.name,
      required: true,
    },
    recipientId: {
      type: Types.ObjectId,
      ref: userModel.collection.name,
      required: true,
    },
    postId: {
      type: Types.ObjectId,
      ref: postModel.collection.name,
      required: true,
    },
    commentId: {
      type: Types.ObjectId,
      ref: commentModel.collection.name,
      required: true,
    },
    type: {
      type: Number,
      enum: enums.notificationType,
      required: true,
    },
    isSeen: {
      type: Boolean,
      default: false,
    },
  },
  {
    toObject: { virtuals: true },
    toJSON: { virtuals: true },
    strictQuery: true,
    timestamps: true,
    strict: true,
  },
);

export type HNotification = HydratedDocument<INotification>;
export const notificationModel = mongoose.model<INotification>(
  "notification",
  notificationSchema,
  "notification",
);
