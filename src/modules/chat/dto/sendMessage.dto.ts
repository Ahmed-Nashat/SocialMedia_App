import type z from "zod";
import { newMessageSchema } from "../chat.validation.js";

type newMessageSchemaDTO = z.infer<ReturnType<typeof newMessageSchema>>;
export type newMessageSchemaContentDTO = newMessageSchemaDTO["content"];
export type newMessageSchemaSentToDTO = newMessageSchemaDTO["sendTo"];
