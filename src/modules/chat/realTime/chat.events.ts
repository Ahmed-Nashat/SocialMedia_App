import { Socket, type Server } from "socket.io";
import { socketValidator } from "../../../common/middleware/validator.js";
import {
  helloSchema,
  newGroupMessageSchema,
  newMessageSchema,
} from "../chat.validation.js";
import { chatService, ChatService } from "../chat.service.js";
import { exceptions, type ISocket } from "../../../common/index.js";
import type { HUser } from "../../../database/index.js";
import {
  cacheService,
  type CacheService,
} from "../../../common/services/cache.service.js";
import { chatTypeEnum } from "../../../common/enum/chat.enum.js";

export class ChatEvents {
  private readonly chatService: ChatService;
  private readonly cacheService: CacheService;
  constructor() {
    this.chatService = chatService;
    this.cacheService = cacheService;
  }

  hello(socket: Socket, io: Server) {
    socket.on("helloo", (data: any) => {
      try {
        socketValidator(helloSchema, data);
        this.helloBE(io, data);
      } catch (e) {
        socket.emit("custom_error", e);
      }
    });
  }

  helloBE(io: Server, data: any) {
    io.emit("hellobe", {
      message: data,
    });
  }

  recieveMessage(socket: ISocket, io: Server) {
    socket.on("sendMessage", async (data) => {
      const { sendTo, content } = socketValidator(newMessageSchema, data);
      try {
        const message = await this.chatService.sendMessage({
          user: socket.user as HUser,
          sendTo,
          content,
        });
        const sockets = await this.cacheService.getSockets({
          userId: sendTo,
        });
        const mySockets = await this.cacheService.getSockets({
          userId: socket.user!._id.toString(),
        });
        const payload = {
          id: message._id.toString(),
          chatId: message.chatId.toString(),
          senderId: socket.user?._id.toString(),
          receiverId: sendTo,
          text: message.content,
          createdAt: message.createdAt,
        };
        // for the reciever
        socket.to(sockets).emit("newmessage", payload);
        // for the sender
        io.to(mySockets).emit("successmessage", payload);
      } catch (e) {
        socket.emit("custom-error", e);
      }
    });
  }

  sendGroupMessage(socket: ISocket, io: Server) {
    socket.on("sendGroupMessage", async (data) => {
      try {
        const { content, groupId } = socketValidator(
          newGroupMessageSchema,
          data,
        );
        const { group, message } = await this.chatService.sendGroupMessage(
          { content, groupId },
          socket.user as HUser,
        );
        const participants = group.participants;
        const sockets: string[] = [];
        // for (const participant of participants) {
        //   const socketId = await this.cacheService.getSockets({
        //     userId: participant.toString(),
        //   });
        //   sockets.push(...socketId);
        // }
        const payload = {
          id: message._id.toString(),
          chatId: groupId,
          chatType: chatTypeEnum.group,
          senderId: socket.user!._id.toString(),
          text: content,
          createdAt: message.createdAt,
        };
        // for the receivers
        socket.to(groupId).emit("newmessage", payload);
        const mySockets = await this.cacheService.getSockets({
          userId: socket.user?._id.toString() as string,
        });
        // for the sender
        io.to(mySockets).emit("successmessage", payload);
      } catch (error) {
        socket.emit("custom-error", {
          message:
            error instanceof exceptions.ApllicationException
              ? error.message
              : "Could not send group message.",
        });
      }
    });
  }

  joinRoom(socket: ISocket, io: Server) {
    socket.on("join_room", (data) => {
      const { roomId } = data;
      // join the room
      socket.join(roomId);
    });
  }
}

export const chatEvents = new ChatEvents();
