import type z from "zod";
import { createGroupSchema } from "../index.js";
export type createGroupSchemaBodyDTO = z.infer<
  ReturnType<typeof createGroupSchema>
>["body"];
