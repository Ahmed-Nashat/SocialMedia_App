import type { Server, Socket } from "socket.io";
import { ChatEvents, chatEvents } from "./chat.events.js";
import {
  cacheService,
  type CacheService,
} from "../../../common/services/cache.service.js";

export class ChatGateway {
  private readonly chatEvents: ChatEvents;
  private readonly cacheService: CacheService;
  constructor() {
    this.chatEvents = chatEvents;
    this.cacheService = cacheService;
  }

  registerEvent(socket: Socket, io: Server) {
    this.chatEvents.hello(socket, io);
    this.chatEvents.recieveMessage(socket, io);
    this.chatEvents.sendGroupMessage(socket, io);
    this.chatEvents.joinRoom(socket, io);
    
  }

  disconnectEvent(socket: Socket, io: Server) {
    socket.on("disconnect", async (data) => {
      const userId = socket.data.user?._id.toString() as string;
      await this.cacheService.removeSocketId({
        userId,
        socketId: socket.id,
      });
    });
  }
}

export const chatGateway = new ChatGateway();
