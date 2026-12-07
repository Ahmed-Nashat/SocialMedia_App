import BaseRepo from "./base.repo.js";
import { chatModel } from "../../database/models/chat.model.js";
import type { IChat } from "../interface/chat.interface.js";

export class ChatRepo extends BaseRepo<IChat> {
  constructor() {
    super(chatModel);
  }
}
export const chatRepo = new ChatRepo();
