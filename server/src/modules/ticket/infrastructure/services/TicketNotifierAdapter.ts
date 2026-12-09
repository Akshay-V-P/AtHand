import { AdminNotificationEvent } from "../../../../shared/events/EventPayloads";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { SocketGateway } from "../../../../shared/infrastructure/services/realtime/SocketGateway";
import { CreateNotificationUseCase } from "../../../notification/application/usecases/CreateNotificationUseCase";
import {
    ITicketNotifier,
    NotifyTicketUserParams,
} from "../../application/ports/ITicketNotifier";

export class TicketNotifierAdapter implements ITicketNotifier {
    private socketGateway?: SocketGateway;

    constructor(
        private readonly eventBus: IEventBus,
        private readonly createNotificationUseCase: CreateNotificationUseCase
    ) {}

    setSocketGateway(gateway: SocketGateway): void {
        this.socketGateway = gateway;
    }

    async notifyUser(params: NotifyTicketUserParams): Promise<void> {
        let savedId: string | undefined;
        let createdAt = new Date().toISOString();

        try {
            const saved = await this.createNotificationUseCase.execute({
                recipientId: params.userId,
                recipientRole: params.recipientRole,
                type: params.type,
                title: params.title,
                message: params.message,
                data: params.data ?? {},
                isRead: false,
            });
            savedId = saved.id;
            if (saved.createdAt) {
                createdAt = new Date(saved.createdAt).toISOString();
            }
        } catch (error) {
            console.error("Failed to persist ticket notification", error);
        }

        try {
            this.socketGateway?.emitToUser(params.userId, "notification:new", {
                ...(savedId ? { id: savedId } : {}),
                recipientRole: params.recipientRole,
                type: params.type,
                title: params.title,
                message: params.message,
                data: params.data ?? {},
                isRead: false,
                createdAt,
            });
        } catch (error) {
            console.error("Failed to emit ticket notification", error);
        }
    }

    notifyAllAdmins(
        params: Omit<NotifyTicketUserParams, "userId" | "recipientRole">
    ): void {
        this.eventBus.publish<AdminNotificationEvent>(
            EVENT_TYPES.ADMIN_NOTIFICATION,
            {
                type: params.type,
                title: params.title,
                message: params.message,
                data: params.data ?? {},
            }
        );
    }
}
