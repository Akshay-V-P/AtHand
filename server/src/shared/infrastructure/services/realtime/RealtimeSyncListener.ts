import {
  OrderSyncEvent,
  QuoteSyncEvent,
  ServiceRequestSyncEvent,
  TicketSyncEvent,
} from "../../../events/EventPayloads";
import { EVENT_TYPES } from "../../../events/EventTypes";
import { IEventBus } from "../../../events/IEventBus";
import { SocketGateway } from "./SocketGateway";

export class RealtimeSyncListener {
  constructor(
    private readonly eventBus: IEventBus,
    private readonly socketGateway: SocketGateway
  ) {}

  register(): void {
    this.eventBus.subscribe<ServiceRequestSyncEvent>(
      EVENT_TYPES.SERVICE_REQUEST_SYNC,
      (event) => this.emitToUsers(event.userIds, EVENT_TYPES.SERVICE_REQUEST_SYNC, event)
    );

    this.eventBus.subscribe<QuoteSyncEvent>(
      EVENT_TYPES.QUOTE_SYNC,
      (event) => this.emitToUsers(event.userIds, EVENT_TYPES.QUOTE_SYNC, event)
    );

    this.eventBus.subscribe<OrderSyncEvent>(
      EVENT_TYPES.ORDER_SYNC,
      (event) => this.emitToUsers(event.userIds, EVENT_TYPES.ORDER_SYNC, event)
    );

    this.eventBus.subscribe<TicketSyncEvent>(
      EVENT_TYPES.TICKET_SYNC,
      (event) => this.emitToUsers(event.userIds, EVENT_TYPES.TICKET_SYNC, event)
    );
  }

  private emitToUsers(userIds: string[], eventName: string, payload: unknown): void {
    const uniqueUserIds = Array.from(new Set(userIds.filter(Boolean)));
    for (const userId of uniqueUserIds) {
      this.socketGateway.emitToUser(userId, eventName, payload);
    }
  }
}
