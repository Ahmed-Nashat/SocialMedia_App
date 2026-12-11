import type z from "zod";
import { getGroupSchema } from "../index.js";
export type getGroupSchemaQueryDTO = z.infer<
  ReturnType<typeof getGroupSchema>
>["query"];
