import BaseRepo from "./base.repo.js";
import { notificationModel } from "../../database/models/notifications.model.js";
import type { INotification } from "../interface/notifications.interface.js";

export class NotificationRepo extends BaseRepo<INotification> {
  constructor() {
    super(notificationModel);
  }
}

export const notificationRepo = new NotificationRepo();
