import { AdminNotificationEvent } from "../../../../shared/events/EventPayloads";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { UserRole } from "../../../auth/domain/enum/UserRole";
import { UserStatus } from "../../../auth/domain/enum/UserStatus";
import UserModel from "../../../auth/infrastructure/database/models/UserModel";
import { INotificationPublisher } from "../ports/INotificationPublisher";
import { CreateNotificationUseCase } from "../usecases/CreateNotificationUseCase";

export class AdminNotificationListener {
  constructor(
    private readonly eventBus: IEventBus,
    private readonly notificationPublisher: INotificationPublisher,
    private readonly createNotificationUseCase: CreateNotificationUseCase
  ) {}

  register(): void {
    this.eventBus.subscribe<AdminNotificationEvent>(
      EVENT_TYPES.ADMIN_NOTIFICATION,
      this.handler
    );
  }

  private handler = async (event: AdminNotificationEvent): Promise<void> => {
    try {
      const admins = await UserModel.find({
        role: UserRole.ADMIN,
        status: UserStatus.ACTIVE,
      })
        .select("_id")
        .lean();

      if (!admins.length) return;

      await Promise.all(
        admins.map(async (admin) => {
          const adminId = admin._id.toString();
          const notificationInput = {
            recipientId: adminId,
            recipientRole: UserRole.ADMIN,
            type: event.type ?? "ADMIN_ALERT",
            title: event.title,
            message: event.message,
            data: event.data ?? {},
            isRead: false,
          };

          let savedId: string | undefined;
          let createdAt = new Date().toISOString();

          try {
            const saved = await this.createNotificationUseCase.execute(notificationInput);
            savedId = saved.id;
            if (saved.createdAt) {
              createdAt = new Date(saved.createdAt).toISOString();
            }
          } catch (error) {
            console.error("Failed to persist admin notification", error);
          }

          try {
            this.notificationPublisher.publishToUser(adminId, "notification:new", {
              ...(savedId ? { id: savedId } : {}),
              recipientRole: UserRole.ADMIN,
              type: notificationInput.type,
              title: notificationInput.title,
              message: notificationInput.message,
              data: notificationInput.data,
              isRead: false,
              createdAt,
            });
          } catch (error) {
            console.error("Failed to publish admin notification", error);
          }
        })
      );
    } catch (error) {
      console.error("Failed to handle ADMIN_NOTIFICATION event", error);
    }
  };
}
