import mongoose, { Types, type HydratedDocument } from "mongoose";
import type { IComment } from "../../common/index.js";
import { userModel } from "./user.model.js";

const commentShema = new mongoose.Schema<IComment>(
  {
    content: {
      type: String,
      minlength: 5,
      maxLength: 5000,
      required: function (): boolean {
        return !this?.attachments?.length;
      },
    },
    tags: [
      {
        type: Types.ObjectId,
        ref: userModel.collection.name,
      },
    ],
    attachments: [String],
    postId: {
      type: Types.ObjectId,
      required: function (): boolean {
        return !this?.commentId!;
      },
    },
    commentId: {
      type: Types.ObjectId,
      ref: "comment",
    },
    deletedAt: Date,
    deletedBy: {
      type: Types.ObjectId,
      ref: userModel.collection.name,
    },
    createdBy: {
      type: Types.ObjectId,
      ref: userModel.collection.name,
    },
  },
  {
    timestamps: true,
    strict: true,
    strictQuery: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

// prevent updating the deleted users
commentShema.pre(
  ["updateOne", "findOneAndUpdate"],
  {
    document: false,
    query: true,
  },
  // return the existing user for admin only
  function () {
    const { paranoid } = this.getFilter();
    if (paranoid !== false) {
      this.setQuery({
        ...this.getQuery(),
        $or: [
          {
            deletedAt: {
              $exists: false,
            },
          },
          {
            deletedAt: null,
          },
        ],
      });
    }
  },
);

// delete the soft deleted users only
commentShema.pre(
  ["deleteOne", "deleteMany", "findOneAndDelete"],
  {
    document: false,
    query: true,
  },
  function () {
    const query = this.getQuery();
    if (!query.force) {
      this.setQuery({
        ...this.getQuery(),
        deletedAt: {
          $exists: true,
          $ne: null,
        },
      });
    }
  },
);

commentShema.virtual("replies", {
  localField: "_id",
  foreignField: "commentId",
  ref: "comment",
});

export type HComment = HydratedDocument<IComment>;
export const commentModel = mongoose.model<IComment>(
  "comment",
  commentShema,
  "comment",
);
