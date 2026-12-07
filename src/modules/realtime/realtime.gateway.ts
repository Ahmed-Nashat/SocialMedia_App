import { Server } from "socket.io";
import { type ISocket, services, enums } from "../../common/index.js";
import {
  tokenService,
  type TokenService,
} from "../../common/utils/token.service.js";
import type { HUser } from "../../database/index.js";
import type { Server as ServerHttp } from "http";
import type { NextFunction } from "express";
import {
  chatGateway,
  type ChatGateway,
} from "../chat/realTime/chat.gateway.js";

export class RealTimeGateWay {
  private readonly tokenService: TokenService;
  private readonly cacheService: services.CacheService;
  private readonly chatGateway: ChatGateway;
  constructor() {
    this.tokenService = tokenService;
    this.cacheService = services.cacheService;
    this.chatGateway = chatGateway;
  }

  private async auth() {
    async (socket: ISocket, next: NextFunction) => {
      try {
        // get token
        const token = socket.handshake.auth.token;
        const user = await this.tokenService.verifyToken({
          token,
          tokenType: enums.tokenTypesEnum.access,
        });
        const userId = user?._id.toString() as string;
        await this.cacheService.addSocketId({
          userId: userId,
          socketId: socket.id,
        });
        socket.user = user as HUser;
      } catch (e: any) {
        next(e);
      }
    };
  }

  initIO(server: ServerHttp) {
    const io = new Server(server, {
      cors: {
        origin: "http://localhost:5501",
        methods: ["GET", "POST"],
      },
    });
    io.on("connection", async (socket: ISocket) => {
      io.use(this.auth);
      this.chatGateway.registerEvent(socket, io);
    });
  }
}

export const realTimeGateWay = new RealTimeGateWay();
