import { z } from "zod";
import type { languageEnum } from "../../common/enum/language.enum.js";

export const helloSchema = (lang: languageEnum) =>
  z.strictObject({
    message: z.string().min(3),
  });
