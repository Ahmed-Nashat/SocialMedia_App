import type z from "zod";
import type {
  listNotificationsSchema,
  markNotificationSeenSchema,
} from "../notification.validation.js";

export type listNotificationsQueryDTO = z.infer<
  ReturnType<typeof listNotificationsSchema>
>["query"];

export type notificationParamsDTO = z.infer<
  ReturnType<typeof markNotificationSeenSchema>
>["params"];
