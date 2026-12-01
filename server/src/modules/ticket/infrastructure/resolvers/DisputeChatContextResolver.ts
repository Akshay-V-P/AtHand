import { isValidObjectId } from "mongoose";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { AppError } from "../../../../shared/errors/AppError";
import { UserRole } from "../../../auth/domain/enum/UserRole";
import { ChatContextType } from "../../../chat/domain/enums/ChatContextType";
import { ChatParticipantRole } from "../../../chat/domain/enums/ChatParticipantRole";
import { ConversationStatus } from "../../../chat/domain/enums/ConversationStatus";
import {
    ChatRequester,
    IChatContextResolver,
    ResolvedChatContext,
    ResolvedChatParticipant,
} from "../../../chat/domain/services/IChatContextResolver";
import { TicketReporterRole } from "../../domain/enums/TicketReporterRole";
import { TicketStatus } from "../../domain/enums/TicketStatus";
import { ITicketRepository } from "../../domain/repositories/ITicketRepository";

export class DisputeChatContextResolver implements IChatContextResolver {
    constructor(private readonly ticketRepository: ITicketRepository) {}

    supports(contextType: ChatContextType): boolean {
        return contextType === ChatContextType.DISPUTE;
    }

    async resolveParticipants(
        contextId: string
    ): Promise<Omit<ResolvedChatContext, "requesterRole"> | null> {
        if (!isValidObjectId(contextId)) {
            return null;
        }

        const ticket = await this.ticketRepository.findById(contextId);
        if (!ticket) {
            return null;
        }

        const participants: ResolvedChatParticipant[] = [
            {
                userId: ticket.reporterId,
                role:
                    ticket.reporterRole === TicketReporterRole.PROVIDER
                        ? ChatParticipantRole.PROVIDER
                        : ChatParticipantRole.CUSTOMER,
            },
        ];

        if (ticket.assignedAdminId) {
            participants.push({
                userId: ticket.assignedAdminId,
                role: ChatParticipantRole.ADMIN,
            });
        }

        if (ticket.includeCounterpartyInChat && ticket.counterpartyUserId) {
            const counterpartyRole =
                ticket.reporterRole === TicketReporterRole.CUSTOMER
                    ? ChatParticipantRole.PROVIDER
                    : ChatParticipantRole.CUSTOMER;
            participants.push({
                userId: ticket.counterpartyUserId,
                role: counterpartyRole,
            });
        }

        const isClosed = ticket.status === TicketStatus.CLOSED;

        return {
            contextType: ChatContextType.DISPUTE,
            contextId: ticket.id || contextId,
            participants,
            isWritable: !isClosed,
            status: isClosed ? ConversationStatus.LOCKED : ConversationStatus.ACTIVE,
            title: `Ticket #${ticket.ticketNumber}`,
            subtitle: ticket.subject,
            metadata: {
                ticketNumber: ticket.ticketNumber,
                ticketStatus: ticket.status,
                ticketCategory: ticket.category,
                includeCounterpartyInChat: ticket.includeCounterpartyInChat,
            },
        };
    }

    async resolve(
        contextId: string,
        requester: ChatRequester
    ): Promise<ResolvedChatContext> {
        if (!isValidObjectId(contextId)) {
            throw new AppError("Invalid ticket ID", HttpStatus.BAD_REQUEST);
        }

        const ticket = await this.ticketRepository.findById(contextId);
        if (!ticket) {
            throw new AppError("Ticket not found", HttpStatus.NOT_FOUND);
        }

        const base = await this.resolveParticipants(contextId);
        if (!base) {
            throw new AppError("Ticket not found", HttpStatus.NOT_FOUND);
        }

        const isAdmin = requester.roles.includes(UserRole.ADMIN);

        if (isAdmin) {
            const alreadyInList = base.participants.some(
                (p) =>
                    p.userId === requester.userId &&
                    p.role === ChatParticipantRole.ADMIN
            );
            const participants = alreadyInList
                ? base.participants
                : [
                      ...base.participants,
                      {
                          userId: requester.userId,
                          role: ChatParticipantRole.ADMIN,
                      },
                  ];

            return {
                ...base,
                participants,
                requesterRole: ChatParticipantRole.ADMIN,
            };
        }

        const matchedParticipant = base.participants.find(
            (p) => p.userId === requester.userId && p.role !== ChatParticipantRole.ADMIN
        );

        if (!matchedParticipant) {
            throw new AppError(
                "Unauthorized to access chat for this ticket",
                HttpStatus.FORBIDDEN
            );
        }

        return {
            ...base,
            requesterRole: matchedParticipant.role,
        };
    }
}
