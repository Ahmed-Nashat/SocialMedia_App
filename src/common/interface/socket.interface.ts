import type { Socket } from "socket.io";
import type { HUser } from "../../database/index.js";

export interface ISocket extends Socket {
  user?: HUser;
}
