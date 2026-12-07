import { Types } from "mongoose";
import {
  chatMessageRepo,
  chatRepo,
  exceptions,
  userRepo,
  type ChatMessageRepo,
  type ChatRepo,
  type UserRepo,
} from "../../common/index.js";
import type { HUser } from "../../database/index.js";
import type { HChat } from "../../database/models/chat.model.js";
import { chatTypeEnum } from "../../common/enum/chat.enum.js";
import type {
  getOVOSchemaQueryDTO,
  newMessageSchemaContentDTO,
  newMessageSchemaSentToDTO,
} from "./dto/index.js";

export class ChatService {
  private readonly chatRepo: ChatRepo;
  private readonly userRepo: UserRepo;
  private readonly chatMessageRepo: ChatMessageRepo;
  constructor() {
    this.chatRepo = chatRepo;
    this.userRepo = userRepo;
    this.chatMessageRepo = chatMessageRepo;
  }

  async ovoChat({
    user,
    query: { page, limit, friendId },
  }: {
    user: HUser;
    query: getOVOSchemaQueryDTO;
  }) {
    const objectFriendId = Types.ObjectId.createFromHexString(friendId);
    const chat = await this.chatRepo.findOne({
      filter: {
        participants: {
          $all: [user._id, objectFriendId],
        },
      },
    });
    if (!chat) throw new exceptions.NotFoundException("Chat not found");
    const messages = await this.chatMessageRepo.paggination({
      filter: {
        chatId: (chat as HChat)._id,
      },
      limit,
      page,
    });
    return {
      chat,
      messages,
    };
  }

  async sendMessage({
    user,
    content,
    sendTo,
  }: {
    user: HUser;
    content: newMessageSchemaContentDTO;
    sendTo: newMessageSchemaSentToDTO;
  }) {
    const friend = await this.userRepo.findOne({
      filter: {
        _id: new Types.ObjectId(sendTo),
        friends: {
          $elemMatch: { $eq: user._id },
        },
      },
    });
    if (!friend) throw new exceptions.BadRequestException("Invalid friend id");
    let chat = await this.chatRepo.findOne({
      filter: {
        participants: {
          $all: [user._id, (friend as HUser)._id],
        },
        type: chatTypeEnum.ovo,
      },
    });
    if (!chat) {
      chat = await this.chatRepo.create({
        data: {
          participants: [user._id, (friend as HUser)._id],
          type: chatTypeEnum.ovo,
        },
      });
    }
    const message = await this.chatMessageRepo.create({
      data: {
        content,
        createdBy: user._id,
        chatId: (chat as HChat)._id,
      },
    });
    return message;
  }
}

export const chatService = new ChatService();
