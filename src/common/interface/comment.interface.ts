import type { Types } from "mongoose";
import type { IUser } from "./user.interface.js";
import type { IPost } from "./post.interface.js";

export interface IComment {
  content?: string;
  attachments?: string[];
  tags?: (Types.ObjectId | IUser)[];
  likes?: (Types.ObjectId | IUser)[];
  postId?: Types.ObjectId | IPost;
  commentId?: Types.ObjectId | IComment;
  createdBy: Types.ObjectId | IUser;
  deletedBy: Types.ObjectId | IUser;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
  restoredAt?: Date;
}
