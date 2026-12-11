import { z } from "zod";
import { languageEnum } from "../../common/enum/language.enum.js";
import { generalFeilds } from "../../common/index.js";
import { group } from "node:console";

export const helloSchema = (lang: languageEnum) =>
  z.object({
    message: z.string().min(3),
  });

export const newMessageSchema = (lang: languageEnum) =>
  z.object({
    content: z.string().min(5).max(5000),
    sendTo: z.string(),
  });

export const newGroupMessageSchema = (lang: languageEnum) =>
  newMessageSchema(lang)
    .omit({ sendTo: true })
    .extend({
      groupId: generalFeilds.id(lang),
    });

export const getOVOSchema = (lang: languageEnum) =>
  z.object({
    query: z.strictObject({
      page: generalFeilds.page(lang),
      limit: generalFeilds.limit(lang),
      friendId: generalFeilds.id(lang),
    }),
  });

export const createGroupSchema = (lang: languageEnum) =>
  z.object({
    body: z.strictObject({
      groupName: z.string().min(5).max(100),
      participants: z.array(generalFeilds.id(lang)).min(2),
    }),
    file: generalFeilds.file(lang).optional(),
  });

export const getGroupSchema = (lang: languageEnum) =>
  z.object({
    params: z.strictObject({
      groupId: generalFeilds.id(lang),
    }),
    query: z.strictObject({
      page: generalFeilds.page(lang),
      limit: generalFeilds.limit(lang),
    }),
  });
