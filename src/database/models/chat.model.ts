import mongoose, { Types, type HydratedDocument } from "mongoose";
import type { IChat } from "../../common/index.js";
import { userModel } from "./user.model.js";
import { chatTypeEnum } from "../../common/enum/chat.enum.js";

const chatSchema = new mongoose.Schema<IChat>(
  {
    participants: {
      type: [Types.ObjectId],
      ref: userModel.collection.name,
    },
    type: {
      type: Number,
      enum: chatTypeEnum,
      default: chatTypeEnum.ovo,
    },
    createdBy: {
      type: Types.ObjectId,
      ref: userModel.collection.name,
    },
    groupName: {
      type: String,
      required: function (this: IChat) {
        return this.type === chatTypeEnum.group;
      },
    },
    groupCover: {
      type: String,
    },
    filePath: String,
  },
  {
    timestamps: true,
    strict: true,
    strictQuery: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

export type HChat = HydratedDocument<IChat>;
export const chatModel = mongoose.model<IChat>("chat", chatSchema, "chat");
