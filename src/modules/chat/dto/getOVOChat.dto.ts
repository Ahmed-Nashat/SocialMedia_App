import type z from "zod";
import { getOVOSchema } from "../chat.validation.js";
export type getOVOSchemaQueryDTO = z.infer<
  ReturnType<typeof getOVOSchema>
>["query"];
