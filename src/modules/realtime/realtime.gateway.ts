import { Server } from "socket.io";
import { type ISocket, services, enums } from "../../common/index.js";
import {
  tokenService,
  type TokenService,
} from "../../common/utils/token.service.js";
import type { HUser } from "../../database/index.js";
import type { Server as ServerHttp } from "http";
import {
  chatGateway,
  type ChatGateway,
} from "../chat/realTime/chat.gateway.js";
import { NotFoundException } from "../../common/exceptions/application.exception.js";

export class RealTimeGateWay {
  private readonly tokenService: TokenService;
  private readonly cacheService: services.CacheService;
  private readonly chatGateway: ChatGateway;
  constructor() {
    this.tokenService = tokenService;
    this.cacheService = services.cacheService;
    this.chatGateway = chatGateway;
  }

  private auth = async (socket: ISocket, next: (error?: Error) => void) => {
    try {
      const token = socket.handshake.auth.token;
      const user = await this.tokenService.verifyToken({
        token,
        tokenType: enums.tokenTypesEnum.access,
      });
      if (!user) return next(new NotFoundException("User not found"));

      await this.cacheService.addSocketId({
        userId: user._id.toString(),
        socketId: socket.id,
      });
      socket.user = user as HUser;
      next();
    } catch (error) {
      next(error instanceof Error ? error : new Error("Authentication failed"));
    }
  };

  initIO(server: ServerHttp) {
    const io = new Server(server, {
      cors: {
        origin: "http://localhost:5501",
        methods: ["GET", "POST"],
      },
    });
    io.use(this.auth);
    io.on("connection", async (socket: ISocket) => {
      this.chatGateway.registerEvent(socket, io);
    });
  }
}

export const realTimeGateWay = new RealTimeGateWay();
