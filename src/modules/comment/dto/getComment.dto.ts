import type z from "zod";
import { getCommentSchema } from "../index.js";

export type getCommentParamsDTO = z.infer<
  ReturnType<typeof getCommentSchema>
>["params"]["postId"];
export type getCommentQueryDTO = z.infer<ReturnType<typeof getCommentSchema>>["query"];
