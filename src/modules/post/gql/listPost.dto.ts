import { z } from "zod";
import type { listPostsSchema } from "./post.schema.js";

export type listPostsDTO = z.infer<ReturnType<typeof listPostsSchema>>;
