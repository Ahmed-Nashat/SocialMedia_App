import z from "zod";
import { generalFeilds, type enums } from "../../common/index.js";

export const createCommentSchema = (lang: enums.languageEnum) =>
  z
    .object({
      params: z.strictObject({
        postId: generalFeilds.id(lang),
      }),
      body: z.strictObject({
        content: z.string().min(5).max(5000).optional(),
        tags: z.array(generalFeilds.id(lang)).optional(),
      }),
      files: z.array(generalFeilds.file(lang)).optional(),
    })
    .superRefine((data, ctx) => {
      if (!data.body.content && data.files?.length! > 0) {
        ctx.addIssue({
          code: "custom",
          path: ["body", "content"],
          message: "Comment can not be empty",
        });
      }
    });

export const updateCommentSchema = (lang: enums.languageEnum) =>
  z
    .object({
      params: z.strictObject({
        commentId: generalFeilds.id(lang),
        postId: generalFeilds.id(lang),
      }),
      body: z.strictObject({
        content: z.string().min(5).max(5000).optional(),
        tags: z.array(generalFeilds.id(lang)).optional(),
      }),
      files: z.array(generalFeilds.file(lang)).optional(),
    })
    .superRefine((data, ctx) => {
      if (!data.body.content && data.files?.length! > 0) {
        ctx.addIssue({
          code: "custom",
          path: ["body", "content"],
          message: "Comment can not be empty",
        });
      }
    });

export const createReplySchema = (lang: enums.languageEnum) =>
  z
    .object({
      params: z.strictObject({
        postId: generalFeilds.id(lang),
        commentId: generalFeilds.id(lang),
      }),
      body: z.strictObject({
        content: z.string().min(5).max(5000).optional(),
        tags: z.array(generalFeilds.id(lang)).optional(),
      }),
      files: z.array(generalFeilds.file(lang)).optional(),
    })
    .superRefine((data, ctx) => {
      if (!data.body.content && data.files?.length! > 0) {
        ctx.addIssue({
          code: "custom",
          path: ["body", "content"],
          message: "Comment can not be empty",
        });
      }
    });

export const getCommentSchema = (lang: enums.languageEnum) =>
  z.object({
    params: z.strictObject({
      postId: generalFeilds.id(lang),
    }),
    query: z.strictObject({
      limit: z.coerce.number().default(10),
      page: z.coerce.number().default(1),
    }),
  });

export const deleteCommentSchema = (lang: enums.languageEnum) =>
  z.object({
    params: z.strictObject({
      commentId: generalFeilds.id(lang),
      postId: generalFeilds.id(lang),
    }),
  });
