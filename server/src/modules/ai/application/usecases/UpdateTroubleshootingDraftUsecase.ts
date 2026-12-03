import { AppError } from "../../../../shared/errors/AppError";
import { BadRequestError } from "../../../../shared/errors/BadRequestError";
import { ConflictError } from "../../../../shared/errors/ConflictError";
import { NotFoundError } from "../../../../shared/errors/NotFoundError";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { CategoryStatus } from "../../../category/domain/enums/CategoryStatus";
import type { ICategoryRepository } from "../../../category/domain/repositories/ICategoryRepository";
import type { TroubleshootingConversation } from "../../domain/entities/TroubleshootingConversation";
import type { ITroubleshootingConversationRepository } from "../../domain/repositories/ITroubleshootingConversationRepository";
import type { UpdateTroubleshootingDraftDTO } from "../dtos/TroubleshootingConversationDTOs";

export class UpdateTroubleshootingDraftUsecase {
    constructor(
        private readonly conversationRepository: ITroubleshootingConversationRepository,
        private readonly categoryRepository: ICategoryRepository
    ) {}

    async execute(
        dto: UpdateTroubleshootingDraftDTO
    ): Promise<TroubleshootingConversation> {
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
                "This conversation does not have an active service request draft"
            );
        }

        if (
            conversation.submissionStatus === "SUBMITTED" ||
            conversation.submissionStatus === "SUBMITTING" ||
            conversation.serviceRequestId
        ) {
            throw new ConflictError(
                "This troubleshooting draft has already been submitted"
            );
        }

        let resolvedCategoryId =
            dto.draft.categoryId !== undefined
                ? dto.draft.categoryId
                : conversation.serviceRequestDraft.categoryId;
        let resolvedCategoryName =
            dto.draft.categoryName !== undefined
                ? dto.draft.categoryName
                : conversation.serviceRequestDraft.categoryName;

        if (resolvedCategoryId) {
            const category =
                await this.categoryRepository.findById(resolvedCategoryId);
            if (!category || category.status !== CategoryStatus.ACTIVE) {
                throw new BadRequestError(
                    "Selected service category is invalid or inactive"
                );
            }
            resolvedCategoryId = category.id ?? resolvedCategoryId;
            resolvedCategoryName = category.name;
        } else {
            resolvedCategoryId = null;
            resolvedCategoryName = null;
        }

        const mergedDraft = {
            title:
                dto.draft.title !== undefined
                    ? dto.draft.title.trim()
                    : conversation.serviceRequestDraft.title,
            description:
                dto.draft.description !== undefined
                    ? dto.draft.description.trim()
                    : conversation.serviceRequestDraft.description,
            categoryId: resolvedCategoryId,
            categoryName: resolvedCategoryName,
            productBrand:
                dto.draft.productBrand !== undefined
                    ? dto.draft.productBrand.trim()
                    : conversation.serviceRequestDraft.productBrand,
            productModel:
                dto.draft.productModel !== undefined
                    ? dto.draft.productModel.trim()
                    : conversation.serviceRequestDraft.productModel,
        };

        const mergedFormState =
            dto.formState !== undefined
                ? {
                      ...(conversation.draftFormState ?? {}),
                      ...(dto.formState ?? {}),
                  }
                : conversation.draftFormState;

        const updated = await this.conversationRepository.updateDraft({
            sessionId: dto.sessionId,
            userId: dto.userId,
            serviceRequestDraft: mergedDraft,
            draftFormState: mergedFormState,
        });

        if (!updated) {
            throw new ConflictError(
                "Unable to update draft because it is already submitted or locked"
            );
        }

        return updated;
    }
}
