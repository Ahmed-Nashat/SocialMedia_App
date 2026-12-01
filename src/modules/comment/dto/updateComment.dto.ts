import type z from "zod";
import { updateCommentSchema } from "../index.js";

export type updateCommentParamsDTO = z.infer<
  ReturnType<typeof updateCommentSchema>
>["params"]["commentId"];
export type updateCommentBodyDTO = z.infer<
  ReturnType<typeof updateCommentSchema>
>["body"];
