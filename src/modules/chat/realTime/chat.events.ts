import type { Server, Socket } from "socket.io";
import { socketValidator } from "../../../common/middleware/validator.js";
import { helloSchema, newMessageSchema } from "../chat.validation.js";
import { chatService, ChatService } from "../chat.service.js";
import type { ISocket } from "../../../common/index.js";
import type { HUser } from "../../../database/index.js";
import {
  cacheService,
  type CacheService,
} from "../../../common/services/cache.service.js";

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
        socket.to(sockets).emit("newmessage", payload);
        io.to(mySockets).emit("successmessage", payload);
      } catch (e) {
        socket.emit("custom-error", e);
      }
    });
  }
}

export const chatEvents = new ChatEvents();
