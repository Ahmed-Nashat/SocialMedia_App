import type z from "zod";
import { createCommentSchema } from "../index.js";

export type createCommentParamsDTO = z.infer<
  ReturnType<typeof createCommentSchema>
>["params"]["postId"];
export type createCommentBodyDTO = z.infer<
  ReturnType<typeof createCommentSchema>
>["body"];
