import { describe, test } from "node:test";
import assert from "node:assert";
import { ProcessTroubleshootingMessageUsecase } from "./application/usecases/ProcessTroubleshootingMessageUsecase";
import { GetTroubleshootingConversationUsecase } from "./application/usecases/GetTroubleshootingConversationUsecase";
import { UpdateTroubleshootingDraftUsecase } from "./application/usecases/UpdateTroubleshootingDraftUsecase";
import { SubmitTroubleshootingServiceRequestUsecase } from "./application/usecases/SubmitTroubleshootingServiceRequestUsecase";
import { CreateServiceRequestUseCase } from "../service-request/application/usecases/CreateServiceRequestUseCase";
import { Category } from "../category/domain/entities/Category";
import { CategoryStatus } from "../category/domain/enums/CategoryStatus";
import { ServiceRequest } from "../service-request/domain/entities/ServiceRequest";
import { ServiceRequestStatus } from "../service-request/domain/enums/ServiceRequestStatus";
import { ServiceRequestUrgency } from "../service-request/domain/enums/ServiceRequestUrgency";
import type { ICategoryRepository } from "../category/domain/repositories/ICategoryRepository";
import type { IServiceRequestRepository } from "../service-request/domain/repositories/IServiceRequestRepository";
import type { IProviderRepository } from "../provider/domain/repositories/IProviderRepository";
import type { IEventBus } from "../../shared/events/IEventBus";
import type { SendTroubleshootingMessageUsecase } from "./application/usecases/SentTroubleshootingMessageUsecase";
import type {
    AppendTurnInput,
    ITroubleshootingConversationRepository,
    UpdateDraftInput,
} from "./domain/repositories/ITroubleshootingConversationRepository";
import type {
    TroubleshootingConversation,
    TroubleshootingConversationSummary,
} from "./domain/entities/TroubleshootingConversation";

class InMemoryConversationRepo implements ITroubleshootingConversationRepository {
    private store = new Map<string, TroubleshootingConversation>();

    async findBySessionId(
        sessionId: string
    ): Promise<TroubleshootingConversation | null> {
        const found = this.store.get(sessionId);
        return found ? structuredClone(found) : null;
    }

    async findSummariesByUserId(
        userId: string
    ): Promise<TroubleshootingConversationSummary[]> {
        return Array.from(this.store.values())
            .filter((c) => c.userId === userId)
            .map((c) => ({
                sessionId: c.sessionId,
                title: c.title,
                lastAction: c.lastAction,
                isResolved: c.isResolved,
                isEscalated: c.isEscalated,
                submissionStatus: c.submissionStatus,
                serviceRequestId: c.serviceRequestId,
                messageCount: c.messages.length,
                lastMessagePreview:
                    c.messages[c.messages.length - 1]?.content ?? "",
                createdAt: c.createdAt ?? new Date(),
                updatedAt: c.updatedAt ?? new Date(),
            }));
    }

    async appendTurn(
        input: AppendTurnInput
    ): Promise<TroubleshootingConversation> {
        const existing = this.store.get(input.sessionId);
        if (!existing) {
            const created: TroubleshootingConversation = {
                id: `conv_${this.store.size + 1}`,
                userId: input.userId,
                sessionId: input.sessionId,
                title:
                    input.serviceRequestDraft?.title ||
                    input.customerMessage.content,
                messages: [input.customerMessage, input.assistantMessage],
                lastAction: input.lastAction,
                isResolved: input.isResolved,
                isEscalated: input.isEscalated,
                serviceRequestDraft: input.serviceRequestDraft ?? null,
                draftFormState: null,
                submissionStatus: input.serviceRequestDraft ? "DRAFT" : "NONE",
                serviceRequestId: null,
                submittedAt: null,
                createdAt: new Date(),
                updatedAt: new Date(),
            };
            this.store.set(input.sessionId, created);
            return structuredClone(created);
        }

        existing.messages.push(input.customerMessage, input.assistantMessage);
        existing.lastAction = input.lastAction;
        existing.isResolved = input.isResolved;
        existing.isEscalated = existing.isEscalated || input.isEscalated;
        if (
            input.serviceRequestDraft &&
            !existing.serviceRequestDraft &&
            existing.submissionStatus !== "SUBMITTED"
        ) {
            existing.serviceRequestDraft = input.serviceRequestDraft;
            existing.submissionStatus = "DRAFT";
        }
        existing.updatedAt = new Date();
        return structuredClone(existing);
    }

    async updateDraft(
        input: UpdateDraftInput
    ): Promise<TroubleshootingConversation | null> {
        const existing = this.store.get(input.sessionId);
        if (
            !existing ||
            existing.userId !== input.userId ||
            (existing.submissionStatus !== "DRAFT" &&
                existing.submissionStatus !== "NONE")
        ) {
            return null;
        }
        existing.serviceRequestDraft = input.serviceRequestDraft;
        if (input.draftFormState !== undefined) {
            existing.draftFormState = input.draftFormState;
        }
        existing.updatedAt = new Date();
        return structuredClone(existing);
    }

    async acquireSubmissionLock(
        sessionId: string,
        userId: string
    ): Promise<TroubleshootingConversation | null> {
        const existing = this.store.get(sessionId);
        if (
            !existing ||
            existing.userId !== userId ||
            !existing.isEscalated ||
            existing.submissionStatus !== "DRAFT" ||
            existing.serviceRequestId !== null
        ) {
            return null;
        }
        existing.submissionStatus = "SUBMITTING";
        return structuredClone(existing);
    }

    async markSubmitted(input: {
        sessionId: string;
        userId: string;
        serviceRequestId: string;
        serviceRequestDraft: UpdateDraftInput["serviceRequestDraft"];
        draftFormState: UpdateDraftInput["draftFormState"];
    }): Promise<TroubleshootingConversation | null> {
        const existing = this.store.get(input.sessionId);
        if (
            !existing ||
            existing.userId !== input.userId ||
            existing.submissionStatus !== "SUBMITTING"
        ) {
            return null;
        }
        existing.submissionStatus = "SUBMITTED";
        existing.serviceRequestId = input.serviceRequestId;
        existing.serviceRequestDraft = input.serviceRequestDraft;
        existing.draftFormState = input.draftFormState ?? null;
        existing.submittedAt = new Date();
        return structuredClone(existing);
    }

    async releaseSubmissionLock(
        sessionId: string,
        userId: string
    ): Promise<void> {
        const existing = this.store.get(sessionId);
        if (
            existing &&
            existing.userId === userId &&
            existing.submissionStatus === "SUBMITTING" &&
            !existing.serviceRequestId
        ) {
            existing.submissionStatus = "DRAFT";
        }
    }
}

describe("AI Troubleshooting Persistence & Submission Flow", () => {
    test("persists multi-turn conversation, rejects cross-user access, saves draft edits, and submits once without providerId", async () => {
        const convRepo = new InMemoryConversationRepo();

        const activeCategory = new Category(
            "Appliance Repair",
            "Home appliances",
            10,
            "appliance-repair",
            "wrench",
            CategoryStatus.ACTIVE,
            "cat_appliance_1"
        );
        const categoryRepo = {
            findById: async (id: string) =>
                id === activeCategory.id ? activeCategory : null,
        } as unknown as ICategoryRepository;

        let turnNumber = 0;
        const mockSendUsecase = {
            execute: async ({ sessionId }: { message: string; sessionId: string }) => {
                turnNumber += 1;
                if (turnNumber === 1) {
                    return {
                        sessionId,
                        assistantResponse: "Check if the power outlet works.",
                        nextAction: "SUGGEST_CHECK" as const,
                        isResolved: false,
                    };
                }
                return {
                    sessionId,
                    assistantResponse:
                        "This requires a certified technician inspection.",
                    nextAction: "ESCALATE" as const,
                    isResolved: false,
                    serviceRequestDraft: {
                        title: "Refrigerator not cooling",
                        description:
                            "Customer reports refrigerator not cooling after outlet check.",
                        categoryId: "cat_appliance_1",
                        categoryName: "Appliance Repair",
                        productBrand: "",
                        productModel: "",
                    },
                };
            },
        } as unknown as SendTroubleshootingMessageUsecase;

        let savedRequestEntity: ServiceRequest | null = null;
        const publishedEvents: Array<{ event: string; payload: unknown }> = [];

        const serviceRequestRepo = {
            save: async (sr: ServiceRequest) => {
                savedRequestEntity = new ServiceRequest(
                    sr.userId,
                    sr.categoryId,
                    sr.address,
                    sr.title,
                    sr.description,
                    sr.urgency,
                    sr.onSite,
                    sr.media,
                    sr.productBrand,
                    sr.productModel,
                    ServiceRequestStatus.OPEN,
                    sr.preferredDate,
                    sr.preferredTimeSlot,
                    "sr_created_101",
                    sr.providerId,
                    new Date(),
                    sr.serviceMode,
                    sr.providerServiceId,
                    undefined,
                    undefined,
                    undefined,
                    sr.source,
                    sr.troubleshooting
                );
                return savedRequestEntity;
            },
        } as unknown as IServiceRequestRepository;

        const providerRepo = {} as IProviderRepository;
        const eventBus: IEventBus = {
            publish: (event, payload) => {
                publishedEvents.push({ event, payload });
            },
            subscribe: () => {},
            unsubscribe: () => {},
        };

        const createServiceRequestUseCase = new CreateServiceRequestUseCase(
            serviceRequestRepo,
            providerRepo,
            eventBus
        );

        const processUsecase = new ProcessTroubleshootingMessageUsecase(
            mockSendUsecase,
            convRepo
        );
        const getUsecase = new GetTroubleshootingConversationUsecase(convRepo);
        const updateDraftUsecase = new UpdateTroubleshootingDraftUsecase(
            convRepo,
            categoryRepo
        );
        const submitUsecase = new SubmitTroubleshootingServiceRequestUsecase(
            convRepo,
            categoryRepo,
            createServiceRequestUseCase
        );

        // 1. Multi-turn persistence
        await processUsecase.execute({
            userId: "user_A",
            sessionId: "sess_1",
            message: "My fridge isn't cooling",
        });

        const turn2 = await processUsecase.execute({
            userId: "user_A",
            sessionId: "sess_1",
            message: "Outlet works, still warm",
        });

        assert.strictEqual(turn2.nextAction, "ESCALATE");
        assert.ok(turn2.serviceRequestDraft);

        // 2. Cross-user access rejected on both GET and POST message
        await assert.rejects(
            () => getUsecase.execute("sess_1", "user_B"),
            (err: any) => err.statusCode === 403
        );
        await assert.rejects(
            () =>
                processUsecase.execute({
                    userId: "user_B",
                    sessionId: "sess_1",
                    message: "hijack",
                }),
            (err: any) => err.statusCode === 403
        );

        // 3. Edit draft and confirm edits persist on retrieval
        await updateDraftUsecase.execute({
            userId: "user_A",
            sessionId: "sess_1",
            draft: {
                title: "LG Fridge not cooling",
                productBrand: "LG",
                productModel: "GL-T372",
            },
            formState: {
                urgency: "HIGH",
                serviceMode: "ONSITE",
            },
        });

        const retrieved = await getUsecase.execute("sess_1", "user_A");
        assert.strictEqual(retrieved.messages.length, 4);
        assert.strictEqual(
            retrieved.serviceRequestDraft?.title,
            "LG Fridge not cooling"
        );
        assert.strictEqual(retrieved.serviceRequestDraft?.productBrand, "LG");
        assert.strictEqual(retrieved.draftFormState?.urgency, "HIGH");

        // 4. Submit service request from draft
        const submitted = await submitUsecase.execute({
            userId: "user_A",
            sessionId: "sess_1",
            title: "LG Fridge not cooling",
            description:
                "Customer reports refrigerator not cooling after outlet check.",
            categoryId: "cat_appliance_1",
            productBrand: "LG",
            productModel: "GL-T372",
            address: {
                houseName: "12B Lakeview",
                area: "MG Road",
                city: "Kochi",
                state: "Kerala",
                pincode: "682016",
                coordinates: {
                    type: "Point",
                    coordinates: [76.2673, 9.9312],
                },
            },
            urgency: ServiceRequestUrgency.HIGH,
            serviceMode: "ONSITE",
        });

        assert.strictEqual(submitted.serviceRequest.id, "sr_created_101");
        assert.strictEqual(submitted.serviceRequest.providerId, undefined);
        assert.strictEqual(
            submitted.serviceRequest.status,
            ServiceRequestStatus.OPEN
        );
        assert.strictEqual(submitted.serviceRequest.source, "AI");
        assert.strictEqual(
            submitted.serviceRequest.troubleshooting?.sessionId,
            "sess_1"
        );
        assert.strictEqual(submitted.conversation.submissionStatus, "SUBMITTED");
        assert.strictEqual(
            submitted.conversation.serviceRequestId,
            "sr_created_101"
        );
        assert.strictEqual(publishedEvents.length, 1);

        // 5. Duplicate submission rejected with 409 Conflict
        await assert.rejects(
            () =>
                submitUsecase.execute({
                    userId: "user_A",
                    sessionId: "sess_1",
                    title: "LG Fridge not cooling",
                    description: "Retry submit",
                    categoryId: "cat_appliance_1",
                    address: {
                        houseName: "12B Lakeview",
                        area: "MG Road",
                        city: "Kochi",
                        state: "Kerala",
                        pincode: "682016",
                        coordinates: {
                            type: "Point",
                            coordinates: [76.2673, 9.9312],
                        },
                    },
                    urgency: ServiceRequestUrgency.HIGH,
                    serviceMode: "ONSITE",
                }),
            (err: any) => err.statusCode === 409
        );
    });
});
