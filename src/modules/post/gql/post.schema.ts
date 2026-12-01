import {z} from "zod";

export const listPostsSchema = () =>
  z.strictObject({
    page: z.number().min(1).optional(),
    limit: z.number().min(1).optional(),
  });

