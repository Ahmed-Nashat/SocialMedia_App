import type { Server, Socket } from "socket.io";
import { ChatEvents, chatEvents } from "./chat.events.js";

export class ChatGateway {
  private readonly chatEvents: ChatEvents;
  constructor() {
    this.chatEvents = chatEvents;
  }

  registerEvent(socket: Socket, io: Server) {
    this.chatEvents.hello(socket, io);
  }

  // disconnectEvent(socket: Socket, io: Server) {
  //  socket.on("disconnect", async (data) => {
  //    const userId = socket.user?._id.toString() as string;
  //    await this.cacheService.removeSocketId({
  //      userId,
  //      socketId: socket.id,
  //    });
  //  });
  // }
}

export const chatGateway = new ChatGateway();

/* 
  socket.on("disconnect", async (data) => {
    const userId = socket.user?._id.toString() as string;
    await this.cacheService.removeSocketId({
      userId,
      socketId: socket.id,
    });
  });
*/
