import { OrderRepository } from "../../infrastructure/database/repositories/OrderRepository";
import { IOrder, IEstimateItem } from "../../domain/entities/OrderEntity";
import { OrderStatus } from "../../domain/enums/OrderStatus";
import { AppError } from "../../../../shared/errors/AppError";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import mongoose from "mongoose";
import ProviderModel from "../../../provider/infrastructure/database/models/ProviderModel";
import { IProviderRepository } from "../../../provider/domain/repositories/IProviderRepository";
import { ICategoryRepository } from "../../../category/domain/repositories/ICategoryRepository";
import { IEventBus } from "../../../../shared/events/IEventBus";
import { OrderStatusEvent } from "../../../../shared/events/EventPayloads";
import { EVENT_TYPES } from "../../../../shared/events/EventTypes";
import { UserRole } from "../../../auth/domain/enum/UserRole";
import { extractEntityId, publishOrderSync } from "../utils/orderActorHelpers";

export class SubmitRepairEstimateUseCase {
    constructor(
        private orderRepository: OrderRepository,
        private readonly eventBus:IEventBus,
        private readonly providerRepository?: IProviderRepository,
        private readonly categoryRepository?: ICategoryRepository,
    ) { }

    async execute(data: {
        orderId: string;
        providerUserId: string;
        items: IEstimateItem[];
        laborCost: number;
        partsCost: number;
        otherCharges?: number;
        totalAmount: number;
        estimatedRepairTime?: string;
        warranty?: string;
        notes?: string;
        updatedIssues?: string[];
        diagnosticPerformed?: boolean;
        diagnosticFee?: number;
        diagnosticWorkDescription?: string;
    }): Promise<IOrder> {
        const order = await this.orderRepository.findById(data.orderId);
        if (!order) throw new AppError("Order not found", HttpStatus.NOT_FOUND);

        const providerUserId = (order.providerId as any)?.userId?.toString() ||
            (order.providerId as any)?._id?.toString() ||
            order.providerId?.toString();

        const rawProvId = (order.providerId as any)?._id?.toString() || order.providerId?.toString();
        let isAuthorized = providerUserId === data.providerUserId;
        if (!isAuthorized && rawProvId && this.providerRepository) {
            const matchedProvider = await this.providerRepository.findById(rawProvId);
            if (matchedProvider && matchedProvider.userId?.toString() === data.providerUserId) {
                isAuthorized = true;
            }
        }
        if (!isAuthorized && rawProvId && mongoose.Types.ObjectId.isValid(rawProvId) && mongoose.connection.readyState === 1) {
            isAuthorized = Boolean(await ProviderModel.exists({ _id: rawProvId, userId: data.providerUserId }));
        }

        if (!isAuthorized) {
            throw new AppError("Unauthorized: Only the assigned technician can submit an estimate", HttpStatus.FORBIDDEN);
        }

        if (
            order.status === OrderStatus.TRAVEL_FEE_PENDING ||
            (order.charges?.travel?.applicable && order.charges.travel.paymentStatus !== "PAID")
        ) {
            throw new AppError(
                "Cannot submit updated estimate before the customer completes the onsite travel fee payment",
                HttpStatus.BAD_REQUEST
            );
        }

        const allowedSubmissionStatuses = new Set<string>([
            OrderStatus.ACCEPTED,
            OrderStatus.SCHEDULED,
            OrderStatus.DIAGNOSIS_IN_PROGRESS,
            OrderStatus.IN_PROGRESS,
        ]);
        if (!allowedSubmissionStatuses.has(String(order.status).toUpperCase())) {
            throw new AppError(
                `Estimate cannot be submitted or modified while order is in ${order.status} status`,
                HttpStatus.BAD_REQUEST
            );
        }

        if (
            typeof data.totalAmount !== "number" ||
            isNaN(data.totalAmount) ||
            !isFinite(data.totalAmount) ||
            data.totalAmount < 0
        ) {
            throw new AppError("Total repair estimate amount must be a non-negative number", HttpStatus.BAD_REQUEST);
        }

        let configuredDiagnosticFee = 0;
        let minDiagnosticFee = 0;
        let maxDiagnosticFee = 5000;

        if (rawProvId && this.providerRepository) {
            const provider =
                (await this.providerRepository.findById(rawProvId)) ||
                (await this.providerRepository.findByUserId(data.providerUserId));
            if (provider) {
                configuredDiagnosticFee = Number(provider.defaultDiagnosticFee || 0);
                if (this.categoryRepository && provider.serviceCategory) {
                    const catId =
                        typeof provider.serviceCategory === "object"
                            ? (provider.serviceCategory as any)?._id?.toString() || (provider.serviceCategory as any)?.id?.toString()
                            : provider.serviceCategory.toString();
                    if (catId) {
                        const category = await this.categoryRepository.findById(catId);
                        if (category) {
                            minDiagnosticFee = category.minDiagnosticFee ?? 0;
                            maxDiagnosticFee = category.maxDiagnosticFee ?? 5000;
                        }
                    }
                }
            }
        }

        const diagnosticPerformed = Boolean(data.diagnosticPerformed);
        let snapshottedDiagnosticFee = 0;
        let diagnosticDescription: string | undefined;

        if (diagnosticPerformed) {
            const trimmedDesc = data.diagnosticWorkDescription?.trim() || "";
            if (!trimmedDesc) {
                throw new AppError(
                    "Diagnostic work description is required when actual diagnosis was performed",
                    HttpStatus.BAD_REQUEST
                );
            }
            diagnosticDescription = trimmedDesc;

            const candidateFee =
                data.diagnosticFee !== undefined && data.diagnosticFee !== null
                    ? Number(data.diagnosticFee)
                    : configuredDiagnosticFee;

            if (isNaN(candidateFee) || !isFinite(candidateFee) || candidateFee < 0) {
                throw new AppError("Diagnostic fee must be a valid non-negative number", HttpStatus.BAD_REQUEST);
            }
            if (candidateFee < minDiagnosticFee || candidateFee > maxDiagnosticFee) {
                throw new AppError(
                    `Diagnostic fee must be between ₹${minDiagnosticFee} and ₹${maxDiagnosticFee} for your service category`,
                    HttpStatus.BAD_REQUEST
                );
            }
            snapshottedDiagnosticFee = Math.round(candidateFee * 100) / 100;
        } else {
            // Inspection only or resolved during inspection: diagnostic fee is strictly 0
            snapshottedDiagnosticFee = 0;
            diagnosticDescription = data.diagnosticWorkDescription?.trim() || undefined;
        }

        const existingTravelCharge = order.charges?.travel ?? {
            applicable: false,
            amount: 0,
            paymentStatus: "NOT_REQUIRED" as const,
        };

        const updates: Partial<IOrder> = {
            status: OrderStatus.ESTIMATE_PENDING_APPROVAL,
            finalAmount: Math.round(data.totalAmount * 100) / 100,
            isAmountRevised: true,
            revisionNotes: data.notes || "Post-diagnosis itemized repair estimate",
            repairEstimate: {
                items: data.items,
                laborCost: data.laborCost,
                partsCost: data.partsCost,
                otherCharges: data.otherCharges || 0,
                totalAmount: Math.round(data.totalAmount * 100) / 100,
                estimatedRepairTime: data.estimatedRepairTime || "1 - 2 hours",
                warranty: data.warranty || "90-day parts and labor warranty",
                notes: data.notes || "",
                status: 'PENDING',
                submittedAt: new Date()
            },
            payment: {
                ...(order.payment || { status: 'PENDING' as const }),
                diagnosisFee: snapshottedDiagnosticFee,
                totalAmount: Math.round(data.totalAmount * 100) / 100,
            },
            charges: {
                travel: existingTravelCharge,
                diagnostic: {
                    performed: diagnosticPerformed,
                    fee: snapshottedDiagnosticFee,
                    configuredFeeSnapshot: Math.round(configuredDiagnosticFee * 100) / 100,
                    status: diagnosticPerformed && snapshottedDiagnosticFee > 0 ? "PENDING" : "NOT_REQUIRED",
                    description: diagnosticDescription,
                },
            },
        };

        if (data.updatedIssues && data.updatedIssues.length > 0) {
            updates.diagnosis = {
                ...(order.diagnosis || {}),
                identifiedIssues: data.updatedIssues,
                completedAt: order.diagnosis?.completedAt || new Date()
            };
        }

        const updated = await this.orderRepository.update(data.orderId, updates);
        if (!updated) throw new AppError("Failed to submit estimate", HttpStatus.INTERNAL_SERVER_ERROR);

        const customerUserId = extractEntityId(updated.customerId);

        if (customerUserId) {
            const diagSuffix =
                diagnosticPerformed && snapshottedDiagnosticFee > 0
                    ? ` (A ₹${snapshottedDiagnosticFee} diagnostic fee applies only if you decline.)`
                    : " (Inspection only — no diagnostic fee if declined.)";

            this.eventBus.publish<OrderStatusEvent>(
                EVENT_TYPES.ORDER_STATUS_EVENT,
                {
                    status: "Estimate updated",
                    orderNumber: updated.orderNumber,
                    userId: customerUserId,
                    recipientRole: UserRole.USER,
                    title: "Repair estimate ready",
                    message: `A repair estimate of ₹${updates.finalAmount} for order #${updated.orderNumber} is awaiting your approval.${diagSuffix}`,
                    data: { orderId: updated.id, orderNumber: updated.orderNumber },
                }
            );
        }
        await publishOrderSync(this.eventBus, updated, "UPDATED");
        return updated;
    }
}
