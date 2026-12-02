import BaseRepo from "./base.repo.js";
import type { ProjectionType, QueryFilter, Types } from "mongoose";
import type { QueryOptions } from "mongoose";
import { commentModel } from "../../database/models/comments.model.js";
import type { IComment } from "../interface/comment.interface.js";

export class CommentRepo extends BaseRepo<IComment> {
  constructor() {
    super(commentModel);
  }

  async findRepliesForPost({ postId }: { postId: Types.ObjectId }) {
    return await this.model
      .find({ postId, commentId: { $ne: null } })
      .populate({
        path: "createdBy",
        select: { firstName: 1, lastName: 1, userName: 1, image: 1 },
      })
      .sort({ createdAt: 1, _id: 1 });
  }

  async findDescendants({ id }: { id: Types.ObjectId }): Promise<Array<{ _id: Types.ObjectId; attachments?: string[] }>> {
    const result = await this.model.aggregate<{
      descendants: Array<{ _id: Types.ObjectId; attachments?: string[] }>;
    }>([
      { $match: { _id: id } },
      {
        $graphLookup: {
          from: this.model.collection.name,
          startWith: "$_id",
          connectFromField: "_id",
          connectToField: "commentId",
          as: "descendants",
        },
      },
      { $project: { descendants: 1 } },
    ]);
    return result[0]?.descendants ?? [];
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
