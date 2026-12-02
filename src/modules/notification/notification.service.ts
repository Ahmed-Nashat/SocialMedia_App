import { Types } from "mongoose";
import { exceptions } from "../../common/index.js";
import type { HUser } from "../../database/index.js";
import {
  notificationRepo,
  type NotificationRepo,
} from "../../common/repo/notification.repo.js";
import type {
  listNotificationsQueryDTO,
  notificationParamsDTO,
} from "./dto/index.js";

class NotificationService {
  private readonly notificationRepo: NotificationRepo;
  private exceptions = exceptions;

  constructor() {
    this.notificationRepo = notificationRepo;
  }

  async listNotifications({
    user,
    query,
  }: {
    user: HUser;
    query: listNotificationsQueryDTO;
  }) {
    const { page, limit } = query;
    const [notifications, unseenCount] = await Promise.all([
      this.notificationRepo.paggination({
        filter: { recipientId: user._id },
        page,
        limit,
        options: {
          sort: { createdAt: -1, _id: -1 },
          populate: {
            path: "senderId",
            select: "firstName lastName userName image",
          },
        },
      }),
      this.notificationRepo.countDocument({
        filter: { recipientId: user._id, isSeen: false },
      }),
    ]);
    return { notifications, unseenCount };
  }

  async markSeen({
    user,
    params,
  }: {
    user: HUser;
    params: notificationParamsDTO;
  }) {
    const { notificationId } = params;
    const notification = await this.notificationRepo.findOneAndUpdate({
      filter: {
        _id: new Types.ObjectId(notificationId),
        recipientId: user._id,
      },
      update: { $set: { isSeen: true } },
    });
    if (!notification) {
      throw new this.exceptions.NotFoundException("Notification not found");
    }
    return notification;
  }

  async markAllSeen({ user }: { user: HUser }) {
    const result = await this.notificationRepo.updateMany({
      filter: { recipientId: user._id, isSeen: false },
      update: { $set: { isSeen: true } },
    });
    return { modifiedCount: result.modifiedCount };
  }

  async deleteNotification({
    user,
    params,
  }: {
    user: HUser;
    params: notificationParamsDTO;
  }) {
    const { notificationId } = params;
    const notification = await this.notificationRepo.findOneAndDelete({
      filter: {
        _id: new Types.ObjectId(notificationId),
        recipientId: user._id,
      },
    });
    if (!notification) {
      throw new this.exceptions.NotFoundException("Notification not found");
    }
    return notification;
  }
}

export const notificationService = new NotificationService();
