import type { Types } from "mongoose";
import type { chatTypeEnum } from "../enum/index.js";
import type { IUser } from "./user.interface.js";

export interface IChat {
  type: chatTypeEnum;
  participants: (Types.ObjectId | IUser)[];
  createdBy: Types.ObjectId | IUser;
  filePath: string;
  groupName?: string;
  groupCover?: string;
  createdAt?: Date;
  updatedAt?: Date;
}
