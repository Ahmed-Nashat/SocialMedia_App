import type z from "zod";
import { createReplySchema } from "../index.js";

export type createReplyParamsDTO = z.infer<
  ReturnType<typeof createReplySchema>
>["params"];
export type createReplyBodyDTO = z.infer<ReturnType<typeof createReplySchema>>["body"];
