import mongoose, { Types, type HydratedDocument } from "mongoose";
import type { IChatMessage } from "../../common/index.js";
import { userModel } from "./user.model.js";
import { chatTypeEnum } from "../../common/enum/chat.enum.js";
import { chatModel } from "./chat.model.js";

const chatMessageSchema = new mongoose.Schema<IChatMessage>(
  {
    content: {
      type: String,
      minLength: 5,
      maxLength: 5000,
      required: function (this) {
        return Boolean(this.attachments?.length);
      },
    },
    chatId: {
      type: Types.ObjectId,
      ref: chatModel.collection.name,
      required: true,
    },
    messageId: {
      type: Types.ObjectId,
      ref: "chatMessage",
    },
    mentions: {
      type: [Types.ObjectId],
      ref: userModel.collection.name,
    },
    attachments: {
      type: String,
    },
    createdBy: {
      type: Types.ObjectId,
      ref: userModel.collection.name,
      required: true,
    },
    deletedBy: {
      type: Types.ObjectId,
      ref: userModel.collection.name,
      required: true,
    },
    seenBy: {
      type: [
        {
          by: {
            type: [Types.ObjectId],
            ref: userModel.collection.name,
          },
          at: Date,
        },
      ],
    },
  },
  {
    timestamps: true,
    strict: true,
    strictQuery: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

export type HIChatMessage = HydratedDocument<IChatMessage>;
export const commentModel = mongoose.model<IChatMessage>(
  "chatMessage",
  chatMessageSchema,
  "chatMessage",
);
