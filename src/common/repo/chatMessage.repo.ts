import BaseRepo from "./base.repo.js";
import { chatMessageModel } from "../../database/models/chatMessage.model.js";
import type { IChatMessage } from "../interface/chatMessages.interface.js";

export class ChatMessageRepo extends BaseRepo<IChatMessage> {
  constructor() {
    super(chatMessageModel);
  }
}
export const chatMessageRepo = new ChatMessageRepo();
