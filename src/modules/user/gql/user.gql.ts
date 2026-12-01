import { getUserByIdArgs } from "./user.args.js";
import { type UserResolver, userResolver } from "./user.resolver.js";
import { getUserByIdResponse } from "./user.types.js";

class UserGQLSchema {
  private readonly userResolver: UserResolver;
  constructor() {
    this.userResolver = userResolver;
  }

  userQuery() {
    return {
      getUserById: {
        type: getUserByIdResponse,
        args: getUserByIdArgs,
        resolve: this.userResolver.getUserById.bind(this.userResolver),
      },
    };
  }

  userMutation() {
    return {};
  }
}

export const userGQLSchema = new UserGQLSchema();
