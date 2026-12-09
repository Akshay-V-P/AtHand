import { OrderStatusEvent } from "../../../../shared/events/EventPayloads";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { UserRole } from "../../../auth/domain/enum/UserRole";
import { INotificationPublisher } from "../ports/INotificationPublisher";
import { CreateNotificationUseCase } from "../usecases/CreateNotificationUseCase";

export class OrderStatusListener {
  constructor(
    private readonly eventBus: IEventBus,
    private readonly notificationPublisher: INotificationPublisher,
    private readonly createNotificationUseCase: CreateNotificationUseCase
  ) {}

  register(): void {
    this.eventBus.subscribe<OrderStatusEvent>(
      EVENT_TYPES.ORDER_STATUS_EVENT,
      this.handler
    );
  }

  private handler = async (event: OrderStatusEvent): Promise<void> => {
    console.log("ORDER_STATUS_EVENT Reached :", event);

    const recipientRole = event.recipientRole ?? UserRole.USER;
    const defaultMessage = event.orderNumber
      ? `Order #${event.orderNumber} status updated: ${event.status}`
      : `Order status updated ${event.status}`;

    const notificationInput = {
      recipientId: event.userId,
      recipientRole,
      type: event.type ?? "ORDER_UPDATED",
      title: event.title ?? "Order status updated",
      message: event.message ?? defaultMessage,
      data: {
        ...(event.orderNumber ? { orderNumber: event.orderNumber } : {}),
        ...(event.data ?? {}),
      },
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
      console.error("Failed to persist order notification ", error);
    }

    try {
      this.notificationPublisher.publishToUser(
        event.userId,
        "notification:new",
        {
          ...(savedId ? { id: savedId } : {}),
          recipientRole,
          type: notificationInput.type,
          title: notificationInput.title,
          message: notificationInput.message,
          data: notificationInput.data,
          isRead: false,
          createdAt,
        }
      );
    } catch (error) {
      console.error("Failed to publish order notification ", error);
    }
  };
}
