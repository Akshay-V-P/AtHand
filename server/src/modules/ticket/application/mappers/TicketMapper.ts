import { Ticket } from "../../domain/entities/Ticket";
import { TicketCallLog } from "../../domain/entities/TicketCallLog";
import { TicketReporterRole } from "../../domain/enums/TicketReporterRole";
import { TicketCallLogDTO, TicketResponseDTO } from "../dtos/TicketDTOs";
import { TicketUserSummary } from "../ports/ITicketUserDirectory";

type ParticipantRole = "CUSTOMER" | "PROVIDER" | "ADMIN";

function resolveDisplayNameByRole(
    summary: TicketUserSummary | undefined,
    role: string
): string | undefined {
    if (!summary) return undefined;
    if (role === TicketReporterRole.PROVIDER) {
        return summary.businessName || summary.name;
    }
    // Customer and Admin participants always display their personal account name.
    return summary.name;
}

function scopeSummaryForRole(
    summary: TicketUserSummary | undefined,
    role: ParticipantRole,
    includeContactDetails: boolean
): TicketUserSummary | undefined {
    if (!summary) return undefined;

    const scoped: TicketUserSummary = {
        id: summary.id,
        name: summary.name,
        avatarUrl: summary.avatarUrl,
        ...(role === "PROVIDER" && summary.businessName
            ? { businessName: summary.businessName }
            : {}),
    };

    if (includeContactDetails) {
        const phone =
            role === "PROVIDER"
                ? summary.providerPhone || summary.phone
                : summary.phone;
        if (summary.email) scoped.email = summary.email;
        if (phone) scoped.phone = phone;
    }

    return scoped;
}

export class TicketMapper {
    static toDTO(
        ticket: Ticket,
        users: Map<string, TicketUserSummary>,
        options: {
            includeInternalNotes: boolean;
            includeContactDetails?: boolean;
        }
    ): TicketResponseDTO {
        const includeContactDetails =
            options.includeContactDetails ?? options.includeInternalNotes;

        const reporter = scopeSummaryForRole(
            users.get(ticket.reporterId),
            ticket.reporterRole,
            includeContactDetails
        );
        const counterpartyRole: ParticipantRole =
            ticket.reporterRole === TicketReporterRole.CUSTOMER
                ? "PROVIDER"
                : "CUSTOMER";
        const counterparty = ticket.counterpartyUserId
            ? scopeSummaryForRole(
                  users.get(ticket.counterpartyUserId),
                  counterpartyRole,
                  includeContactDetails
              )
            : undefined;
        const assignedAdmin = ticket.assignedAdminId
            ? scopeSummaryForRole(
                  users.get(ticket.assignedAdminId),
                  "ADMIN",
                  includeContactDetails
              )
            : undefined;

        return {
            id: ticket.id || "",
            ticketNumber: ticket.ticketNumber,
            reporterId: ticket.reporterId,
            reporterRole: ticket.reporterRole,
            ...(reporter ? { reporter } : {}),
            category: ticket.category,
            ...(ticket.referenceId ? { referenceId: ticket.referenceId } : {}),
            ...(ticket.referenceLabel
                ? { referenceLabel: ticket.referenceLabel }
                : {}),
            referenceSnapshot: ticket.referenceSnapshot ?? {},
            ...(ticket.counterpartyUserId
                ? { counterpartyUserId: ticket.counterpartyUserId }
                : {}),
            ...(counterparty ? { counterparty } : {}),
            includeCounterpartyInChat: ticket.includeCounterpartyInChat,
            subject: ticket.subject,
            description: ticket.description,
            attachments: ticket.attachments ?? [],
            priority: ticket.priority,
            status: ticket.status,
            ...(ticket.assignedAdminId
                ? { assignedAdminId: ticket.assignedAdminId }
                : {}),
            ...(assignedAdmin ? { assignedAdmin } : {}),
            ...(ticket.assignedByAdminId
                ? { assignedByAdminId: ticket.assignedByAdminId }
                : {}),
            ...(ticket.assignedAt
                ? { assignedAt: ticket.assignedAt.toISOString() }
                : {}),
            ...(ticket.resolutionSummary
                ? { resolutionSummary: ticket.resolutionSummary }
                : {}),
            ...(ticket.resolvedAt
                ? { resolvedAt: ticket.resolvedAt.toISOString() }
                : {}),
            ...(ticket.closedAt
                ? { closedAt: ticket.closedAt.toISOString() }
                : {}),
            activities: (ticket.activities ?? []).map((a) => ({
                id: a.id,
                type: a.type,
                actorId: a.actorId,
                actorRole: a.actorRole,
                actorName:
                    a.actorName ||
                    resolveDisplayNameByRole(users.get(a.actorId), a.actorRole),
                message: a.message,
                metadata: a.metadata,
                createdAt: a.createdAt.toISOString(),
            })),
            ...(options.includeInternalNotes
                ? {
                      internalNotes: (ticket.internalNotes ?? []).map((n) => ({
                          id: n.id,
                          authorId: n.authorId,
                          authorName: n.authorName || users.get(n.authorId)?.name,
                          content: n.content,
                          createdAt: n.createdAt.toISOString(),
                      })),
                  }
                : {}),
            createdAt: ticket.createdAt?.toISOString(),
            updatedAt: ticket.updatedAt?.toISOString(),
        };
    }

    static toCallLogDTO(
        log: TicketCallLog,
        users: Map<string, TicketUserSummary>,
        options: { includePhoneNumber?: boolean } = {}
    ): TicketCallLogDTO {
        const includePhoneNumber = options.includePhoneNumber ?? true;
        return {
            id: log.id || "",
            ticketId: log.ticketId,
            actorId: log.actorId,
            actorRole: log.actorRole,
            actorName: resolveDisplayNameByRole(
                users.get(log.actorId),
                log.actorRole
            ),
            ...(log.targetUserId ? { targetUserId: log.targetUserId } : {}),
            ...(log.targetRole ? { targetRole: log.targetRole } : {}),
            ...(log.targetUserId && users.get(log.targetUserId)
                ? {
                      targetName: resolveDisplayNameByRole(
                          users.get(log.targetUserId),
                          log.targetRole || ""
                      ),
                  }
                : {}),
            ...(includePhoneNumber ? { phoneNumber: log.phoneNumber } : {}),
            callType: log.callType,
            outcome: log.outcome,
            ...(log.preferredTime ? { preferredTime: log.preferredTime } : {}),
            ...(typeof log.durationSeconds === "number"
                ? { durationSeconds: log.durationSeconds }
                : {}),
            ...(log.notes ? { notes: log.notes } : {}),
            createdAt: (log.createdAt ?? new Date()).toISOString(),
        };
    }
}
