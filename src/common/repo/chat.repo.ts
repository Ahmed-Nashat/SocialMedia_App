import type { Types } from "mongoose";
import BaseRepo from "./base.repo.js";
import { chatModel } from "../../database/models/chat.model.js";
import { chatTypeEnum } from "../enum/chat.enum.js";
import type { IChat } from "../interface/chat.interface.js";

export class ChatRepo extends BaseRepo<IChat> {
  constructor() {
    super(chatModel);
  }

  findGroupsForUser(userId: Types.ObjectId) {
    return this.model
      .find(
        { type: chatTypeEnum.group, participants: userId },
        { _id: 1, groupName: 1, groupCover: 1 },
      )
      .sort({ updatedAt: -1, _id: -1 })
      .lean()
      .exec();
  }
}
export const chatRepo = new ChatRepo();
