import { z } from "zod";
import { languageEnum } from "../../common/enum/language.enum.js";
import { generalFeilds } from "../../common/index.js";

export const helloSchema = (lang: languageEnum) =>
  z.strictObject({
    message: z.string().min(3),
  });

export const newMessageSchema = (lang: languageEnum) =>
  z.strictObject({
    content: z.string().min(5).max(5000),
    sendTo: z.string(),
  });

export const getOVOSchema = (lang: languageEnum) =>
  z.strictObject({
    query: z.object({
      page: generalFeilds.page(lang),
      limit: generalFeilds.limit(lang),
      friendId: generalFeilds.id(lang),
    }),
  });
