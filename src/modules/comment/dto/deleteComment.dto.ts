import type z from "zod";
import { deleteCommentSchema } from "../index.js";

export type deleteCommentParamsDTO = z.infer<
  ReturnType<typeof deleteCommentSchema>
>["params"];
