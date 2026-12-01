import { Types } from "mongoose";
import {
  enums,
  services,
  userRepo,
  type UserRepo,
} from "../../../common/index.js";
import { GraphQLError } from "graphql";
import type { Request } from "express";
import {
  tokenService,
  type TokenService,
} from "../../../common/utils/index.js";
import { GQLAuthorization } from "../../../common/middleware/authorization.js";
import type { HUser } from "../../../database/index.js";

export class UserResolver {
  private readonly userRepo: UserRepo;
  private readonly tokenService: TokenService;
  constructor() {
    this.userRepo = userRepo;
    this.tokenService = tokenService;
    this.getUserById.bind(this);
  }

  getUserById = async (
    _: unknown,
    { id }: { id: string },
    { req }: { req: Request },
  ) => {
    const thisUser = await this.tokenService.GQLAuth(req);
    GQLAuthorization([enums.roleEnum.admin], thisUser as HUser);
    const user = await this.userRepo.findById({
      id: new Types.ObjectId(id),
    });
    if (!user) throw new GraphQLError("User not found");
    return {
      message: "User fetched",
      user,
    };
  };
}

export const userResolver = new UserResolver();
