import type { Server, Socket } from "socket.io";
import { socketValidator } from "../../../common/middleware/validator.js";
import { helloSchema } from "../chat.validation.js";

export class ChatEvents {
  constructor() {}

  hello(socket: Socket, io: Server) {
    socket.on("helloo", (data: any) => {
      try {
        socketValidator(helloSchema, data);
        this.helloBE(io, data);
      } catch (e) {
        socket.emit("connect_error", e);
      }
    });
  }

  helloBE(io: Server, data: any) {
    io.emit("hellobe", {
      message: data,
    });
  }
}

export const chatEvents = new ChatEvents();
