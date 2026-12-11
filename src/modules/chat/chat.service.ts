import { Types } from "mongoose";
import {
  chatMessageRepo,
  exceptions,
  chatRepo,
  userRepo,
  type ChatRepo,
  type UserRepo,
  type ChatMessageRepo,
  type IFile,
  type IChat,
  type IPgginate,
} from "../../common/index.js";
import type { HUser, HChatMessage, HChat } from "../../database/index.js";
import { chatTypeEnum } from "../../common/enum/chat.enum.js";
import { storageEnum } from "../../common/enum/storage.enum.js";
import { s3Service, type S3Service } from "../../common/services/s3.service.js";
import type {
  createGroupSchemaBodyDTO,
  getGroupSchemaQueryDTO,
  getOVOSchemaQueryDTO,
  newMessageSchemaContentDTO,
  newMessageSchemaSentToDTO,
} from "./dto/index.js";

export class ChatService {
  private readonly chatRepo: ChatRepo;
  private readonly userRepo: UserRepo;
  private readonly s3Service: S3Service;
  private readonly chatMessageRepo: ChatMessageRepo;
  constructor() {
    this.chatRepo = chatRepo;
    this.userRepo = userRepo;
    this.s3Service = s3Service;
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
  }): Promise<HChatMessage> {
    const friend = await this.userRepo.findOne({
      filter: {
        _id: new Types.ObjectId(sendTo),
        // must be a friend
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

  listGroups(user: HUser) {
    return this.chatRepo.findGroupsForUser(user._id);
  }

  async createGroup({
    user,
    body: { groupName, participants },
    file,
  }: {
    user: HUser;
    body: createGroupSchemaBodyDTO;
    file: IFile;
  }): Promise<IChat> {
    const part: Types.ObjectId[] = participants.map(
      (userId) => new Types.ObjectId(userId),
    );
    if (part.includes(user._id)) part.filter((id) => id != user._id);
    const exists = await this.userRepo.countDocument({
      filter: {
        _id: { $in: part },
      },
    });
    if (exists !== part.length)
      throw new exceptions.NotFoundException(
        "Failed to find one or all provided users",
      );
    const filePath = `chat/group/${groupName}-${Date.now()}`;
    let url;
    if (file) {
      url = await this.s3Service.uploadAsset({
        folder: filePath,
        file,
        storage: storageEnum.memory,
      });
    }
    const group = await this.chatRepo.create({
      data: {
        participants: [...part, user._id],
        filePath,
        groupName: groupName,
        type: chatTypeEnum.group,
        ...(url ? { groupCover: url } : {}),
      },
    });
    return group.toJSON();
  }

  async getGroup({
    groupId,
    user,
    query: { page, limit },
  }: {
    groupId: string;
    user: HUser;
    query: getGroupSchemaQueryDTO;
  }): Promise<IPgginate<HChatMessage> | null> {
    const group = await this.chatRepo.findOne({
      filter: {
        _id: new Types.ObjectId(groupId),
        participants: user._id,
        type: chatTypeEnum.group,
      },
    });
    if (!group) throw new exceptions.NotFoundException("Group not exists");
    const messages: IPgginate<HChatMessage> =
      await this.chatMessageRepo.paggination({
        filter: {
          chatId: group._id,
        },
        limit,
        page,
        options: {
          sort: {
            createdAt: -1,
            _id: -1,
          },
        },
      });
    return messages;
  }

  async sendGroupMessage(
    { content, groupId }: { content: string; groupId: string },
    user: HUser,
  ) {
    const group: HChat | null = await this.chatRepo.findOne({
      filter: {
        _id: new Types.ObjectId(groupId),
        participants: user._id,
      },
    });
    if (!group) throw new exceptions.NotFoundException("Group not found");

    const message: HChatMessage = await this.chatMessageRepo.create({
      data: {
        chatId: group._id,
        content,
        createdBy: user._id,
      },
    });
    return { message: message.toObject(), group: group.toObject() };
  }
}

export const chatService = new ChatService();
