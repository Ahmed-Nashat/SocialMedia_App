import BaseRepo from "./base.repo.js";
import type { ProjectionType, QueryFilter } from "mongoose";
import type { QueryOptions } from "mongoose";
import { commentModel } from "../../database/models/comments.model.js";
import type { IComment } from "../interface/comment.interface.js";

export class CommentRepo extends BaseRepo<IComment> {
  constructor() {
    super(commentModel);
  }

  async findMany({
    filter = {},
    projection = null,
    options = {},
  }: {
    filter?: QueryFilter<IComment>;
    projection?: ProjectionType<IComment> | null;
    options?: QueryOptions<IComment>;
  }): Promise<IComment[]> {
    return await this.model.find(filter, projection, options);
  }
}
export const commentRepo = new CommentRepo();
