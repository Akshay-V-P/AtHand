import { AppError } from "../../../../shared/errors/AppError";
import { BadRequestError } from "../../../../shared/errors/BadRequestError";
import { ConflictError } from "../../../../shared/errors/ConflictError";
import { NotFoundError } from "../../../../shared/errors/NotFoundError";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { CategoryStatus } from "../../../category/domain/enums/CategoryStatus";
import type { ICategoryRepository } from "../../../category/domain/repositories/ICategoryRepository";
import type { CreateServiceRequestUseCase } from "../../../service-request/application/usecases/CreateServiceRequestUseCase";
import type { ServiceRequest } from "../../../service-request/domain/entities/ServiceRequest";
import { ServiceRequestUrgency } from "../../../service-request/domain/enums/ServiceRequestUrgency";
import type {
    TroubleshootingConversation,
    TroubleshootingDraftFormState,
} from "../../domain/entities/TroubleshootingConversation";
import type { ITroubleshootingConversationRepository } from "../../domain/repositories/ITroubleshootingConversationRepository";
import type { SubmitTroubleshootingServiceRequestDTO } from "../dtos/TroubleshootingConversationDTOs";
import type { ServiceRequestDraftDTO } from "../dtos/ServiceRequestDraftDTO";

export interface SubmitTroubleshootingServiceRequestResult {
    serviceRequest: ServiceRequest;
    conversation: TroubleshootingConversation;
}

export class SubmitTroubleshootingServiceRequestUsecase {
    constructor(
        private readonly conversationRepository: ITroubleshootingConversationRepository,
        private readonly categoryRepository: ICategoryRepository,
        private readonly createServiceRequestUseCase: CreateServiceRequestUseCase
    ) {}

    async execute(
        dto: SubmitTroubleshootingServiceRequestDTO
    ): Promise<SubmitTroubleshootingServiceRequestResult> {
        const conversation =
            await this.conversationRepository.findBySessionId(dto.sessionId);

        if (!conversation) {
            throw new NotFoundError("Troubleshooting conversation not found");
        }

        if (conversation.userId !== dto.userId) {
            throw new AppError(
                "You do not have access to this troubleshooting conversation",
                HttpStatus.FORBIDDEN
            );
        }

        if (!conversation.isEscalated || !conversation.serviceRequestDraft) {
            throw new BadRequestError(
                "This troubleshooting conversation has not escalated to a service request draft"
            );
        }

        if (
            conversation.submissionStatus === "SUBMITTED" ||
            conversation.submissionStatus === "SUBMITTING" ||
            conversation.serviceRequestId
        ) {
            throw new ConflictError(
                "A service request has already been submitted for this conversation"
            );
        }

        const category = await this.categoryRepository.findById(dto.categoryId);
        if (!category || category.status !== CategoryStatus.ACTIVE) {
            throw new BadRequestError(
                "Please select an active service category"
            );
        }

        const title = dto.title.trim();
        const description = dto.description.trim();
        if (!title || !description) {
            throw new BadRequestError("Title and description are required");
        }

        const { address } = dto;
        if (
            !address ||
            !address.houseName?.trim() ||
            !address.area?.trim() ||
            !address.city?.trim() ||
            !address.state?.trim() ||
            !address.pincode?.trim() ||
            !Array.isArray(address.coordinates?.coordinates) ||
            address.coordinates.coordinates.length !== 2
        ) {
            throw new BadRequestError(
                "A complete service address with coordinates is required"
            );
        }

        const lockedConversation =
            await this.conversationRepository.acquireSubmissionLock(
                dto.sessionId,
                dto.userId
            );

        if (!lockedConversation) {
            throw new ConflictError(
                "A service request is already being submitted or has been submitted for this conversation"
            );
        }

        const normalizedDraft: ServiceRequestDraftDTO = {
            title,
            description,
            categoryId: category.id ?? dto.categoryId,
            categoryName: category.name,
            productBrand: (dto.productBrand ?? "").trim(),
            productModel: (dto.productModel ?? "").trim(),
        };

        const normalizedFormState: TroubleshootingDraftFormState = {
            selectedAddressId: dto.selectedAddressId,
            address: {
                houseName: address.houseName.trim(),
                area: address.area.trim(),
                city: address.city.trim(),
                state: address.state.trim(),
                pincode: address.pincode.trim(),
                coordinates: {
                    type: "Point",
                    coordinates: [
                        Number(address.coordinates.coordinates[0]),
                        Number(address.coordinates.coordinates[1]),
                    ],
                },
            },
            urgency: dto.urgency,
            serviceMode: dto.serviceMode,
            preferredDate: dto.preferredDate || undefined,
            preferredTimeSlot: dto.preferredTimeSlot || undefined,
            media: dto.media ?? [],
        };

        const attemptedSteps = lockedConversation.messages
            .filter(
                (msg) =>
                    msg.role === "assistant" &&
                    msg.nextAction === "SUGGEST_CHECK"
            )
            .map((msg) => msg.content);

        let createdRequest: ServiceRequest;
        try {
            createdRequest = await this.createServiceRequestUseCase.execute({
                userId: dto.userId,
                categoryId: category.id ?? dto.categoryId,
                address: normalizedFormState.address!,
                title,
                description,
                urgency: dto.urgency as ServiceRequestUrgency,
                onSite: dto.serviceMode === "ONSITE",
                serviceMode: dto.serviceMode,
                media: normalizedFormState.media ?? [],
                productBrand: normalizedDraft.productBrand || "Generic",
                productModel: normalizedDraft.productModel || "Standard",
                preferredDate: dto.preferredDate
                    ? new Date(dto.preferredDate)
                    : undefined,
                preferredTimeSlot: dto.preferredTimeSlot || undefined,
                source: "AI",
                troubleshooting: {
                    sessionId: dto.sessionId,
                    diagnosis: null,
                    attemptedSteps,
                    outcome: "ESCALATED",
                },
            });
        } catch (error) {
            await this.conversationRepository.releaseSubmissionLock(
                dto.sessionId,
                dto.userId
            );
            throw error;
        }

        if (!createdRequest.id) {
            await this.conversationRepository.releaseSubmissionLock(
                dto.sessionId,
                dto.userId
            );
            throw new Error(
                "Service request was created without an identifier"
            );
        }

        const updatedConversation =
            await this.conversationRepository.markSubmitted({
                sessionId: dto.sessionId,
                userId: dto.userId,
                serviceRequestId: createdRequest.id,
                serviceRequestDraft: normalizedDraft,
                draftFormState: normalizedFormState,
            });

        return {
            serviceRequest: createdRequest,
            conversation: updatedConversation ?? {
                ...lockedConversation,
                serviceRequestDraft: normalizedDraft,
                draftFormState: normalizedFormState,
                submissionStatus: "SUBMITTED",
                serviceRequestId: createdRequest.id,
                submittedAt: new Date(),
            },
        };
    }
}
