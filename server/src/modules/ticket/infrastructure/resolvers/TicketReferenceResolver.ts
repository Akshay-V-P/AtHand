import { isValidObjectId } from "mongoose";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { AppError } from "../../../../shared/errors/AppError";
import UserModel from "../../../auth/infrastructure/database/models/UserModel";
import {
    extractEntityId,
    resolveProviderUserId,
} from "../../../order/application/utils/orderActorHelpers";
import { OrderRepository } from "../../../order/infrastructure/database/repositories/OrderRepository";
import { IPaymentRepository } from "../../../payment/domain/interfaces/IPaymentRepository";
import ProviderModel from "../../../provider/infrastructure/database/models/ProviderModel";
import { WalletType } from "../../../wallet/domain/entities/Wallet";
import { IWalletRepository } from "../../../wallet/domain/repositories/IWalletRepository";
import { IWalletTransactionRepository } from "../../../wallet/domain/repositories/IWalletTransactionRepository";
import { TicketCategory } from "../../domain/enums/TicketCategory";
import { TicketReporterRole } from "../../domain/enums/TicketReporterRole";
import {
    ITicketReferenceResolver,
    LinkableResourceItem,
    ResolvedTicketReference,
} from "../../domain/services/ITicketReferenceResolver";

export class TicketReferenceResolver implements ITicketReferenceResolver {
    constructor(
        private readonly orderRepository: OrderRepository,
        private readonly walletRepository: IWalletRepository,
        private readonly walletTransactionRepository: IWalletTransactionRepository,
        private readonly paymentRepository: IPaymentRepository
    ) {}

    async resolveReference(params: {
        category: TicketCategory;
        referenceId?: string;
        reporterId: string;
        reporterRole: TicketReporterRole;
    }): Promise<ResolvedTicketReference> {
        const { category, referenceId, reporterId, reporterRole } = params;

        switch (category) {
            case TicketCategory.ORDER: {
                if (!referenceId) {
                    return {
                        referenceLabel: "Order Inquiry",
                        referenceSnapshot: { category: TicketCategory.ORDER },
                    };
                }
                if (!isValidObjectId(referenceId)) {
                    throw new AppError("Invalid order reference ID", HttpStatus.BAD_REQUEST);
                }

                const order = await this.orderRepository.findById(referenceId);
                if (!order) {
                    throw new AppError("Referenced order not found", HttpStatus.NOT_FOUND);
                }

                const customerUserId = extractEntityId(order.customerId);
                const providerUserId = await resolveProviderUserId(order.providerId);

                if (
                    reporterRole === TicketReporterRole.CUSTOMER &&
                    customerUserId !== reporterId
                ) {
                    throw new AppError(
                        "You can only raise an order ticket for your own order",
                        HttpStatus.FORBIDDEN
                    );
                }
                if (
                    reporterRole === TicketReporterRole.PROVIDER &&
                    providerUserId !== reporterId
                ) {
                    throw new AppError(
                        "You can only raise an order ticket for an order assigned to you",
                        HttpStatus.FORBIDDEN
                    );
                }

                const requestObj =
                    order.requestId && typeof (order.requestId as unknown) === "object"
                        ? (order.requestId as unknown as { title?: string })
                        : null;
                const providerObj =
                    order.providerId && typeof (order.providerId as unknown) === "object"
                        ? (order.providerId as unknown as { businessName?: string })
                        : null;
                const customerObj =
                    order.customerId && typeof (order.customerId as unknown) === "object"
                        ? (order.customerId as unknown as { name?: string })
                        : null;

                const counterpartyUserId =
                    reporterRole === TicketReporterRole.CUSTOMER
                        ? providerUserId
                        : customerUserId;

                return {
                    referenceId: order.id || referenceId,
                    referenceLabel: `Order #${order.orderNumber}`,
                    counterpartyUserId,
                    referenceSnapshot: {
                        orderId: order.id || referenceId,
                        orderNumber: order.orderNumber,
                        orderStatus: order.status,
                        serviceMode: order.serviceMode,
                        amount: order.finalAmount ?? order.initialQuoteAmount,
                        requestTitle: requestObj?.title,
                        providerBusinessName: providerObj?.businessName,
                        customerName: customerObj?.name,
                    },
                };
            }

            case TicketCategory.TRANSACTION: {
                if (!referenceId) {
                    return {
                        referenceLabel: "Wallet Transaction Inquiry",
                        referenceSnapshot: { category: TicketCategory.TRANSACTION },
                    };
                }
                if (!isValidObjectId(referenceId)) {
                    throw new AppError(
                        "Invalid transaction reference ID",
                        HttpStatus.BAD_REQUEST
                    );
                }

                const tx = await this.walletTransactionRepository.findById(referenceId);
                if (!tx) {
                    throw new AppError(
                        "Referenced wallet transaction not found",
                        HttpStatus.NOT_FOUND
                    );
                }

                const wallet = await this.walletRepository.findById(tx.walletId);
                if (!wallet || wallet.userId !== reporterId) {
                    throw new AppError(
                        "You can only reference your own wallet transaction",
                        HttpStatus.FORBIDDEN
                    );
                }

                return {
                    referenceId: tx.id || referenceId,
                    referenceLabel: `${tx.type} • ₹${tx.amount}`,
                    referenceSnapshot: {
                        transactionId: tx.id || referenceId,
                        walletId: tx.walletId,
                        walletType: wallet.type,
                        type: tx.type,
                        category: tx.category,
                        amount: tx.amount,
                        balanceAfter: tx.balanceAfter,
                        status: tx.status,
                        description: tx.description,
                        createdAt: tx.createdAt,
                    },
                };
            }

            case TicketCategory.WALLET: {
                const expectedType =
                    reporterRole === TicketReporterRole.PROVIDER
                        ? WalletType.PROVIDER
                        : WalletType.CUSTOMER;

                const wallet = referenceId
                    ? await this.walletRepository.findById(referenceId)
                    : await this.walletRepository.findByUserAndType(reporterId, expectedType);

                if (referenceId && (!wallet || wallet.userId !== reporterId)) {
                    throw new AppError(
                        "You can only reference your own wallet",
                        HttpStatus.FORBIDDEN
                    );
                }

                if (!wallet) {
                    return {
                        referenceLabel: `${expectedType} Wallet`,
                        referenceSnapshot: { walletType: expectedType },
                    };
                }

                return {
                    referenceId: wallet.id,
                    referenceLabel: `${wallet.type} Wallet (₹${wallet.balance})`,
                    referenceSnapshot: {
                        walletId: wallet.id,
                        walletType: wallet.type,
                        balance: wallet.balance,
                        currency: wallet.currency,
                        status: wallet.status,
                    },
                };
            }

            case TicketCategory.PAYMENT: {
                if (!referenceId) {
                    return {
                        referenceLabel: "Payment Inquiry",
                        referenceSnapshot: { category: TicketCategory.PAYMENT },
                    };
                }
                if (!isValidObjectId(referenceId)) {
                    throw new AppError("Invalid payment reference ID", HttpStatus.BAD_REQUEST);
                }

                const payment = await this.paymentRepository.findById(referenceId);
                if (!payment) {
                    throw new AppError("Referenced payment not found", HttpStatus.NOT_FOUND);
                }

                let authorized = payment.userId === reporterId;
                if (
                    !authorized &&
                    reporterRole === TicketReporterRole.PROVIDER &&
                    isValidObjectId(payment.referenceId)
                ) {
                    const order = await this.orderRepository.findById(payment.referenceId);
                    if (order) {
                        const provUserId = await resolveProviderUserId(order.providerId);
                        authorized = provUserId === reporterId;
                    }
                }

                if (!authorized) {
                    throw new AppError(
                        "You can only reference your own payment record",
                        HttpStatus.FORBIDDEN
                    );
                }

                return {
                    referenceId: payment.id || referenceId,
                    referenceLabel: `Payment ₹${payment.amount} (${payment.status})`,
                    referenceSnapshot: {
                        paymentId: payment.id || referenceId,
                        amount: payment.amount,
                        currency: payment.currency,
                        purpose: payment.purpose,
                        gateway: payment.gateway,
                        status: payment.status,
                        razorpayOrderId: payment.razorpayOrderId,
                        razorpayPaymentId: payment.razorpayPaymentId,
                        failureReason: payment.failureReason,
                    },
                };
            }

            case TicketCategory.ACCOUNT: {
                const [user, provider] = await Promise.all([
                    isValidObjectId(reporterId)
                        ? UserModel.findById(reporterId)
                              .select("name email phone status isVerified role")
                              .lean()
                        : null,
                    reporterRole === TicketReporterRole.PROVIDER &&
                    isValidObjectId(reporterId)
                        ? ProviderModel.findOne({ userId: reporterId })
                              .select("businessName status email phone")
                              .lean()
                        : null,
                ]);

                return {
                    referenceId: reporterId,
                    referenceLabel:
                        reporterRole === TicketReporterRole.PROVIDER && provider?.businessName
                            ? `Provider Account • ${provider.businessName}`
                            : `Account • ${user?.email || reporterId}`,
                    referenceSnapshot: {
                        accountId: reporterId,
                        name: user?.name,
                        email: user?.email,
                        phone: user?.phone,
                        accountStatus: user?.status,
                        isVerified: user?.isVerified,
                        ...(provider
                            ? {
                                  businessName: provider.businessName,
                                  providerStatus: provider.status,
                              }
                            : {}),
                    },
                };
            }

            case TicketCategory.GENERAL:
            default: {
                return {
                    referenceLabel: "General Support",
                    referenceSnapshot: {
                        category: TicketCategory.GENERAL,
                        reporterRole,
                    },
                };
            }
        }
    }

    async listLinkableResources(params: {
        category: TicketCategory;
        reporterId: string;
        reporterRole: TicketReporterRole;
    }): Promise<LinkableResourceItem[]> {
        const { category, reporterId, reporterRole } = params;

        switch (category) {
            case TicketCategory.ORDER: {
                const orders =
                    reporterRole === TicketReporterRole.PROVIDER
                        ? (await this.orderRepository.findByProviderId(reporterId, 1, 20)).items
                        : (await this.orderRepository.findByCustomerId(reporterId, 1, 20)).data;

                return orders.map((order) => {
                    const reqObj =
                        order.requestId && typeof (order.requestId as unknown) === "object"
                            ? (order.requestId as unknown as { title?: string })
                            : null;
                    return {
                        id: order.id || "",
                        label: `Order #${order.orderNumber}`,
                        subtitle: reqObj?.title || `${order.serviceMode} • ${order.status}`,
                        status: order.status,
                        amount: order.finalAmount ?? order.initialQuoteAmount,
                        createdAt: order.createdAt
                            ? new Date(order.createdAt).toISOString()
                            : undefined,
                    };
                });
            }

            case TicketCategory.WALLET: {
                const walletType =
                    reporterRole === TicketReporterRole.PROVIDER
                        ? WalletType.PROVIDER
                        : WalletType.CUSTOMER;
                const wallet = await this.walletRepository.findByUserAndType(
                    reporterId,
                    walletType
                );
                if (!wallet || !wallet.id) return [];

                return [
                    {
                        id: wallet.id,
                        label: `${wallet.type} Wallet`,
                        subtitle: `Balance: ₹${wallet.balance.toFixed(2)} • ${wallet.status}`,
                        status: wallet.status,
                        amount: wallet.balance,
                    },
                ];
            }

            case TicketCategory.TRANSACTION: {
                const walletType =
                    reporterRole === TicketReporterRole.PROVIDER
                        ? WalletType.PROVIDER
                        : WalletType.CUSTOMER;
                const wallet = await this.walletRepository.findByUserAndType(
                    reporterId,
                    walletType
                );
                if (!wallet || !wallet.id) return [];

                const txResult = await this.walletTransactionRepository.findPaginatedByWalletId({
                    walletId: wallet.id,
                    page: 1,
                    limit: 20,
                });

                return txResult.items.map((tx) => ({
                    id: tx.id || "",
                    label: `${tx.type} ₹${tx.amount} (${tx.category})`,
                    subtitle: tx.description,
                    status: tx.status,
                    amount: tx.amount,
                    createdAt: tx.createdAt
                        ? new Date(tx.createdAt).toISOString()
                        : undefined,
                }));
            }

            case TicketCategory.PAYMENT: {
                const payments = await this.paymentRepository.findByUserId(reporterId);
                return payments.slice(0, 20).map((payment) => ({
                    id: payment.id || "",
                    label: `₹${payment.amount} • ${payment.gateway}`,
                    subtitle: `${payment.purpose} • ${payment.razorpayOrderId || payment.referenceId}`,
                    status: payment.status,
                    amount: payment.amount,
                    createdAt: payment.createdAt
                        ? new Date(payment.createdAt).toISOString()
                        : undefined,
                }));
            }

            default:
                return [];
        }
    }
}
