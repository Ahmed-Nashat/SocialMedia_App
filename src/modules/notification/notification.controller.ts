import { Router, type Request } from "express";
import {
  authMiddleware,
  respopnseFormatter,
  validator,
} from "../../common/index.js";
import type { HUser } from "../../database/index.js";
import { notificationService } from "./notification.service.js";
import {
  listNotificationsSchema,
  markNotificationSeenSchema,
} from "./notification.validation.js";

export const notificationRouter = Router();

notificationRouter.get(
  "/",
  authMiddleware,
  validator(listNotificationsSchema),
  respopnseFormatter(async (req: Request) => {
    const data = await notificationService.listNotifications({
      user: req.user as HUser,
      query: req.validate.query,
    });
    return { msg: "Notifications retrieved", data, status: 200 };
  }),
);

notificationRouter.patch(
  "/seen",
  authMiddleware,
  respopnseFormatter(async (req: Request) => {
    const data = await notificationService.markAllSeen({ user: req.user as HUser });
    return {
      msg: "Notifications marked as seen",
      data,
      status: 200,
    };
  }),
);

notificationRouter.patch(
  "/:notificationId/seen",
  authMiddleware,
  validator(markNotificationSeenSchema),
  respopnseFormatter(async (req: Request) => {
    const data = await notificationService.markSeen({
      user: req.user as HUser,
      params: req.validate.params,
    });
    return {
      msg: "Notification marked as seen",
      data,
      status: 200,
    };
  }),
);

notificationRouter.delete(
  "/:notificationId",
  authMiddleware,
  validator(markNotificationSeenSchema),
  respopnseFormatter(async (req: Request) => {
    await notificationService.deleteNotification({
      user: req.user as HUser,
      params: req.validate.params,
    });
    return { msg: "Notification deleted", status: 200 };
  }),
);
