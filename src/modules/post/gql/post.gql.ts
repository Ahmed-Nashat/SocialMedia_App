import { listPostsArgs } from "./post.args.js";
import { type PostResolver, postResolver } from "./post.resolver.js";
import { listPostsResponse } from "./post.types.js";

class PostGQLSchema {
  private readonly postResolver: PostResolver;
  constructor() {
    this.postResolver = postResolver;
  }

  postQuery() {
    return {
      listPosts: {
        type: listPostsResponse,
        args: listPostsArgs,
        resolve: this.postResolver.listPosts,
      },
    };
  }

  postMutation() {
    return {};
  }
}

export const postGQLSchema = new PostGQLSchema();
