import type { Types } from "mongoose";
import type { IChat,IUser } from "./index.js";

export interface IChatMessage {
  content?: string;
  attachments?: string[];
  chatId: Types.ObjectId | IChat;
  messageId?: Types.ObjectId | IChatMessage;
  mentions?: (Types.ObjectId | IUser)[];
  seenBy?: {
    at: Date;
    by: Types.ObjectId | IUser;
  }[];
  createdBy: Types.ObjectId | IUser;
  deletedBy: Types.ObjectId | IUser;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}
