import type { Types } from "mongoose";
import type { IUser } from "./user.interface.js";
import type { IPost } from "./post.interface.js";
import type { enums } from "../index.js";

export interface INotification {
  senderId: Types.ObjectId | IUser;
  recipientId: Types.ObjectId | IUser;
  postId: Types.ObjectId | IPost;
  commentId: Types.ObjectId;
  type: enums.notificationType;
  isSeen?: boolean;
  createdAt: Date;
}
