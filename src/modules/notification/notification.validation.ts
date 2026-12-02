import { z } from "zod";
import { generalFeilds, type enums } from "../../common/index.js";

export const listNotificationsSchema = (_lang: enums.languageEnum) =>
  z.object({
    query: z.strictObject({
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(10),
    }),
  });

export const markNotificationSeenSchema = (lang: enums.languageEnum) =>
  z.object({
    params: z.strictObject({ notificationId: generalFeilds.id(lang) }),
  });
