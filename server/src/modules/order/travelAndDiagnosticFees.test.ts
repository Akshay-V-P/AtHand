import { describe, test } from "node:test";
import assert from "node:assert";

import { Category } from "../category/domain/entities/Category";
import { CategoryStatus } from "../category/domain/enums/CategoryStatus";
import { ICategoryRepository } from "../category/domain/repositories/ICategoryRepository";
import { CreateCategoryUsecase } from "../category/application/usecases/CreateCategoryUsecase";
import { UpdateCategoryUsecase } from "../category/application/usecases/UpdateCategoryUsecase";

import { Provider } from "../provider/domain/entities/Provider";
import { ProviderStatus } from "../provider/domain/enums/ProviderStatus";
import { IProviderRepository } from "../provider/domain/repositories/IProviderRepository";
import { UpdateProviderUsecase } from "../provider/application/usecases/UpdateProviderUsecase";
import { CreateProviderServiceUsecase } from "../provider-service/application/usecases/CreateProviderServiceUsecase";
import { IProviderServiceRepository } from "../provider-service/domain/repositories/IProviderServiceRepository";
import { ProviderService } from "../provider-service/domain/entities/ProviderService";
import { PricingType } from "../provider-service/domain/enums/PricingType";

import { ServiceRequest } from "../service-request/domain/entities/ServiceRequest";
import { ServiceRequestStatus } from "../service-request/domain/enums/ServiceRequestStatus";
import { ServiceRequestUrgency } from "../service-request/domain/enums/ServiceRequestUrgency";
import { IServiceRequestRepository } from "../service-request/domain/repositories/IServiceRequestRepository";
import { CreateServiceRequestUseCase } from "../service-request/application/usecases/CreateServiceRequestUseCase";
import { SubmitTroubleshootingServiceRequestUsecase } from "../ai/application/usecases/SubmitTroubleshootingServiceRequestUsecase";
import { ITroubleshootingConversationRepository } from "../ai/domain/repositories/ITroubleshootingConversationRepository";
import { TroubleshootingConversation } from "../ai/domain/entities/TroubleshootingConversation";

import { Quote } from "../quote/domain/entities/Quote";
import { QuoteStatus } from "../quote/domain/enums/QuoteStatus";
import { IQuoteRepository } from "../quote/domain/interfaces/IQuoteRepository";
import { CreateQuoteUseCase } from "../quote/application/usecases/CreateQuoteUseCase";
import { EditQuoteUseCase } from "../quote/application/usecases/EditQuoteUseCase";
import { QuoteController } from "../quote/presentation/controllers/QuoteController";

import { IOrder } from "./domain/entities/OrderEntity";
import { OrderStatus } from "./domain/enums/OrderStatus";
import { OrderRepository } from "./infrastructure/database/repositories/OrderRepository";
import { CreateOrderUseCase } from "./application/usecases/CreateOrderUseCase";
import { SubmitDiagnosisUseCase } from "./application/usecases/SubmitDiagnosisUseCase";
import { SubmitRepairEstimateUseCase } from "./application/usecases/SubmitRepairEstimateUseCase";
import { CustomerEstimateDecisionUseCase } from "./application/usecases/CustomerEstimateDecisionUseCase";
import { CompleteRepairUseCase } from "./application/usecases/CompleteRepairUseCase";
import { ProcessOrderPaymentUseCase } from "./application/usecases/ProcessOrderPaymentUseCase";

import { Payment } from "../payment/domain/entities/Payment";
import { PaymentPurpose } from "../payment/domain/enums/PaymentPurpose";
import { IPaymentRepository } from "../payment/domain/interfaces/IPaymentRepository";
import { PlatformCommissionLedger, CommissionChargeType } from "../payment/domain/entities/PlatformCommissionLedger";
import { ICommissionLedgerRepository } from "../payment/domain/interfaces/ICommissionLedgerRepository";
import { WebhookEvent } from "../payment/domain/entities/WebhookEvent";
import { IWebhookEventRepository } from "../payment/domain/interfaces/IWebhookEventRepository";
import { IRazorpayGateway, RazorpayPaymentDetails } from "../payment/domain/interfaces/IRazorpayGateway";
import { InitiatePaymentUseCase } from "../payment/application/usecases/InitiatePaymentUseCase";
import { VerifyPaymentUseCase } from "../payment/application/usecases/VerifyPaymentUseCase";
import { ProcessWebhookUseCase } from "../payment/application/usecases/ProcessWebhookUseCase";
import { DistributeOrderPaymentUseCase } from "../payment/application/usecases/DistributeOrderPaymentUseCase";
import { PayOrderWithWalletUseCase } from "../payment/application/usecases/PayOrderWithWalletUseCase";

import { Wallet, WalletStatus, WalletType } from "../wallet/domain/entities/Wallet";
import { WalletTransaction } from "../wallet/domain/entities/WalletTransaction";
import { IWalletRepository } from "../wallet/domain/repositories/IWalletRepository";
import { IWalletTransactionRepository } from "../wallet/domain/repositories/IWalletTransactionRepository";
import { CreateWalletTransactionUseCase } from "../wallet/application/usecases/CreateWalletTransactionUseCase";

import { ServiceMode } from "../../shared/enums/ServiceMode";
import { IEventBus } from "../../shared/events/IEventBus";

const noopEventBus: IEventBus = {
    publish: () => {},
    subscribe: () => {},
    unsubscribe: () => {},
};

class InMemoryCategoryRepository implements ICategoryRepository {
    private items = new Map<string, Category>();
    private seq = 1;

    async findAll() {
        const items = Array.from(this.items.values());
        return { items, totalItems: items.length, page: 1, limit: 10, totalPages: 1 };
    }
    async findActiveForDropdown() {
        return Array.from(this.items.values())
            .filter((c) => c.status === CategoryStatus.ACTIVE)
            .map((c) => ({ id: c.id!, name: c.name }));
    }
    async findActivePublicCategories() {
        return [];
    }
    async findById(id: string) {
        return this.items.get(id) ?? null;
    }
    async findBySlug(slug: string) {
        for (const c of this.items.values()) {
            if (c.slug === slug) return c;
        }
        return null;
    }
    async create(category: Category) {
        const id = category.id ?? `cat_${this.seq++}`;
        const saved = new Category(
            category.name,
            category.description,
            category.commissionPercentage,
            category.slug,
            category.icon,
            category.status,
            id,
            category.minTravelFee,
            category.maxTravelFee,
            category.minDiagnosticFee,
            category.maxDiagnosticFee
        );
        this.items.set(id, saved);
        return saved;
    }
    async update(category: Category) {
        if (!category.id || !this.items.has(category.id)) return null;
        this.items.set(category.id, category);
        return category;
    }
    async updateStatus(id: string, status: CategoryStatus) {
        const existing = this.items.get(id);
        if (!existing) return null;
        const updated = new Category(
            existing.name,
            existing.description,
            existing.commissionPercentage,
            existing.slug,
            existing.icon,
            status,
            existing.id,
            existing.minTravelFee,
            existing.maxTravelFee,
            existing.minDiagnosticFee,
            existing.maxDiagnosticFee
        );
        this.items.set(id, updated);
        return updated;
    }
}

class InMemoryProviderRepository implements IProviderRepository {
    private items = new Map<string, Provider>();
    private seq = 1;

    async create(provider: Provider) {
        const id = provider.id ?? `prov_${this.seq++}`;
        const saved = new Provider(
            provider.userId,
            provider.businessName,
            provider.contactPerson,
            provider.phone,
            provider.email,
            provider.serviceCategory,
            provider.location,
            provider.serviceRadius,
            provider.status,
            provider.experience,
            provider.averageRating,
            provider.totalReview,
            provider.completedJobs,
            id,
            provider.about,
            provider.availability,
            provider.avgResponseTime,
            provider.offersOnsite,
            provider.travelFee,
            provider.defaultDiagnosticFee
        );
        this.items.set(id, saved);
        return saved;
    }
    async save(provider: Provider) {
        return this.create(provider);
    }
    async findById(id: string) {
        return this.items.get(id) ?? null;
    }
    async findPublicById(id: string) {
        return this.items.get(id) ?? null;
    }
    async findNearbyPublicProviders() {
        return [];
    }
    async findByEmail(email: string) {
        for (const p of this.items.values()) {
            if (p.email === email) return p;
        }
        return null;
    }
    async findByUserId(userId: string) {
        for (const p of this.items.values()) {
            if (p.userId === userId) return p;
        }
        return null;
    }
    async findMany() {
        return Array.from(this.items.values());
    }
    async findCount() {
        return this.items.size;
    }
    async update(id: string, data: any) {
        const existing = this.items.get(id);
        if (!existing) return null;
        const updated = new Provider(
            existing.userId,
            data.businessName ?? existing.businessName,
            data.contactPerson ?? existing.contactPerson,
            data.phone ?? existing.phone,
            data.email ?? existing.email,
            data.serviceCategory ?? existing.serviceCategory,
            data.location ?? existing.location,
            data.serviceRadius ?? existing.serviceRadius,
            data.status ?? existing.status,
            data.experience ?? existing.experience,
            existing.averageRating,
            existing.totalReview,
            existing.completedJobs,
            existing.id,
            data.about ?? existing.about,
            data.availability ?? existing.availability,
            data.avgResponseTime ?? existing.avgResponseTime,
            data.offersOnsite !== undefined ? Boolean(data.offersOnsite) : existing.offersOnsite,
            data.travelFee !== undefined ? Number(data.travelFee) : existing.travelFee,
            data.defaultDiagnosticFee !== undefined
                ? Number(data.defaultDiagnosticFee)
                : existing.defaultDiagnosticFee
        );
        this.items.set(id, updated);
        return updated;
    }
}

class InMemoryProviderServiceRepository implements IProviderServiceRepository {
    private items = new Map<string, ProviderService>();
    private seq = 1;

    async create(service: ProviderService) {
        const id = service.id ?? `psvc_${this.seq++}`;
        const saved = { ...service, id } as ProviderService;
        this.items.set(id, saved);
        return saved;
    }
    async update(service: ProviderService) {
        if (!service.id || !this.items.has(service.id)) return null;
        this.items.set(service.id, service);
        return service;
    }
    async updateStatus() {
        return null;
    }
    async findById(id: string) {
        return this.items.get(id) ?? null;
    }
    async findByProviderId(providerId: string, page: number, limit: number) {
        const items = Array.from(this.items.values()).filter((s) => s.providerId === providerId);
        return { items, totalItems: items.length, page, limit, totalPages: 1 };
    }
    async findAll() {
        return { items: [], totalItems: 0, page: 1, limit: 10, totalPages: 0 };
    }
    async getStatsByProviderId() {
        return { total: 0, active: 0, inactive: 0, blocked: 0 } as any;
    }
    async findNearbyServices() {
        return { items: [], totalItems: 0, page: 1, limit: 10, totalPages: 0 };
    }
    async findPopularServices() {
        return [];
    }
    async countServiceByCategoryId() {
        return 0;
    }
    async getCatalogAnalytics() {
        return {} as any;
    }
}

class InMemoryServiceRequestRepository implements IServiceRequestRepository {
    private items = new Map<string, ServiceRequest>();
    private seq = 1;

    async save(req: ServiceRequest) {
        const id = req.id ?? `req_${this.seq++}`;
        const saved = new ServiceRequest(
            req.userId,
            req.categoryId,
            req.address,
            req.title,
            req.description,
            req.urgency,
            req.onSite,
            req.media,
            req.productBrand,
            req.productModel,
            req.status,
            req.preferredDate,
            req.preferredTimeSlot,
            id,
            req.providerId,
            req.createdAt ?? new Date(),
            req.serviceMode,
            req.providerServiceId,
            req.targetProvider,
            req.targetService,
            req.category,
            req.source,
            req.troubleshooting
        );
        this.items.set(id, saved);
        return saved;
    }
    async findById(id: string) {
        return this.items.get(id) ?? null;
    }
    async findByUserId(userId: string) {
        const data = Array.from(this.items.values()).filter((r) => r.userId === userId);
        return { data, total: data.length };
    }
    async update(id: string, updates: Partial<ServiceRequest>) {
        const existing = this.items.get(id);
        if (!existing) return null;
        const updated = { ...existing, ...updates } as ServiceRequest;
        this.items.set(id, updated);
        return updated;
    }
    async findNearbyRequests() {
        return { data: [], total: 0 };
    }
}

class InMemoryQuoteRepository implements IQuoteRepository {
    private items = new Map<string, Quote>();
    private seq = 1;

    async create(quote: Quote) {
        const id = quote.id ?? `quote_${this.seq++}`;
        const saved = new Quote(
            quote.requestId,
            quote.providerId,
            quote.estimatedTotal,
            quote.laborCost,
            quote.partsCost,
            quote.estimatedRepairTime,
            quote.technicalNotes,
            quote.status,
            quote.includeWarrenty,
            id,
            new Date(),
            new Date()
        );
        this.items.set(id, saved);
        return saved;
    }
    async findById(id: string) {
        return this.items.get(id) ?? null;
    }
    async findByRequestId(requestId: string) {
        return Array.from(this.items.values()).filter((q) => q.requestId === requestId);
    }
    async findByProviderId(providerId: string) {
        const data = Array.from(this.items.values()).filter((q) => q.providerId === providerId);
        return { data, count: data.length };
    }
    async update(id: string, updates: Partial<Quote>) {
        const existing = this.items.get(id);
        if (!existing) return null;
        const updated = { ...existing, ...updates, updatedAt: new Date() } as Quote;
        this.items.set(id, updated);
        return updated;
    }
    async updateStatus(id: string, status: QuoteStatus) {
        return this.update(id, { status });
    }
    async delete(id: string) {
        return this.items.delete(id);
    }
}

class InMemoryOrderRepository {
    private items = new Map<string, IOrder>();
    private seq = 1;

    async create(order: Partial<IOrder>): Promise<IOrder> {
        const id = `order_${this.seq++}`;
        const saved: IOrder = {
            ...order,
            id,
            createdAt: new Date(),
            updatedAt: new Date(),
        } as IOrder;
        this.items.set(id, saved);
        return saved;
    }
    async findById(id: string): Promise<IOrder | null> {
        return this.items.get(id) ?? null;
    }
    async findByRequestId(requestId: string): Promise<IOrder | null> {
        for (const o of this.items.values()) {
            if (o.requestId === requestId) return o;
        }
        return null;
    }
    async update(id: string, updates: Partial<IOrder>): Promise<IOrder | null> {
        const existing = this.items.get(id);
        if (!existing) return null;
        const updated = { ...existing, ...updates, updatedAt: new Date() } as IOrder;
        this.items.set(id, updated);
        return updated;
    }
}

class InMemoryPaymentRepository implements IPaymentRepository {
    private items = new Map<string, Payment>();
    private seq = 1;

    async create(data: Omit<Payment, "id">) {
        const id = `pay_${this.seq++}`;
        const saved: Payment = { ...data, id, createdAt: new Date(), updatedAt: new Date() };
        this.items.set(id, saved);
        return saved;
    }
    async findById(id: string) {
        return this.items.get(id) ?? null;
    }
    async findByRazorpayOrderId(razorpayOrderId: string) {
        for (const p of this.items.values()) {
            if (p.razorpayOrderId === razorpayOrderId) return p;
        }
        return null;
    }
    async findByRazorpayPaymentId(razorpayPaymentId: string) {
        for (const p of this.items.values()) {
            if (p.razorpayPaymentId === razorpayPaymentId) return p;
        }
        return null;
    }
    async findByReferenceId(referenceId: string) {
        return Array.from(this.items.values()).filter((p) => p.referenceId === referenceId);
    }
    async findByUserId(userId: string) {
        return Array.from(this.items.values()).filter((p) => p.userId === userId);
    }
    async update(id: string, data: Partial<Payment>) {
        const existing = this.items.get(id);
        if (!existing) return null;
        const updated = { ...existing, ...data, updatedAt: new Date() };
        this.items.set(id, updated);
        return updated;
    }
}

class InMemoryWalletRepository implements IWalletRepository {
    private items = new Map<string, Wallet>();
    private seq = 1;

    async create(input: Wallet) {
        const existing = await this.findByUserAndType(input.userId, input.type);
        if (existing) return { wallet: existing, created: false };
        const id = input.id ?? `wal_${this.seq++}`;
        const saved: Wallet = {
            ...input,
            id,
            createdAt: new Date(),
            updatedAt: new Date(),
        };
        this.items.set(id, saved);
        return { wallet: saved, created: true };
    }
    async findById(id: string) {
        return this.items.get(id) ?? null;
    }
    async findByUserId(userId: string, type?: WalletType) {
        for (const w of this.items.values()) {
            if (w.userId === userId && (!type || w.type === type)) return w;
        }
        return null;
    }
    async findByUserAndType(userId: string, type: WalletType) {
        for (const w of this.items.values()) {
            if (w.userId === userId && w.type === type) return w;
        }
        return null;
    }
    async update(id: string, input: Partial<Wallet>) {
        const existing = this.items.get(id);
        if (!existing) return null;
        const updated: Wallet = {
            ...existing,
            balance: input.balance !== undefined ? input.balance : existing.balance,
            status: input.status ?? existing.status,
            updatedAt: new Date(),
        };
        this.items.set(id, updated);
        return updated;
    }
    async delete(id: string) {
        return this.items.delete(id);
    }
}

class InMemoryWalletTransactionRepository implements IWalletTransactionRepository {
    public items: WalletTransaction[] = [];
    private seq = 1;

    async create(tx: WalletTransaction) {
        const saved: WalletTransaction = {
            ...tx,
            id: `wtx_${this.seq++}`,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };
        this.items.push(saved);
        return saved;
    }
    async findById(id: string) {
        return this.items.find((t) => t.id === id) ?? null;
    }
    async findByWalletId(walletId: string) {
        return this.items.filter((t) => t.walletId === walletId);
    }
    async findPaginatedByWalletId() {
        return { items: [], totalItems: 0, page: 1, limit: 10, totalPages: 0 };
    }
}

class InMemoryCommissionLedgerRepository implements ICommissionLedgerRepository {
    public items: PlatformCommissionLedger[] = [];
    private seq = 1;

    async create(data: Omit<PlatformCommissionLedger, "id">) {
        const chargeType = data.chargeType || "ORDER_PAYMENT";
        const dup = this.items.find(
            (l) => l.orderId === data.orderId && (l.chargeType || "ORDER_PAYMENT") === chargeType
        );
        if (dup) {
            const err: any = new Error("E11000 duplicate key error");
            err.code = 11000;
            throw err;
        }
        const saved: PlatformCommissionLedger = {
            ...data,
            chargeType,
            id: `ledger_${this.seq++}`,
            createdAt: new Date(),
            updatedAt: new Date(),
        };
        this.items.push(saved);
        return saved;
    }
    async findById(id: string) {
        return this.items.find((l) => l.id === id) ?? null;
    }
    async findByOrderId(orderId: string) {
        return this.items.find((l) => l.orderId === orderId) ?? null;
    }
    async findByOrderIdAndChargeType(orderId: string, chargeType: CommissionChargeType) {
        return (
            this.items.find(
                (l) => l.orderId === orderId && (l.chargeType || "ORDER_PAYMENT") === chargeType
            ) ?? null
        );
    }
    async findByPaymentId(paymentId: string) {
        return this.items.find((l) => l.paymentId === paymentId) ?? null;
    }
    async update(id: string, data: Partial<PlatformCommissionLedger>) {
        const idx = this.items.findIndex((l) => l.id === id);
        if (idx === -1) return null;
        this.items[idx] = { ...this.items[idx], ...data, updatedAt: new Date() };
        return this.items[idx];
    }
    async findAll() {
        return { items: this.items, total: this.items.length, page: 1, totalPages: 1 };
    }
    async findAllForReport() {
        return { items: this.items, total: this.items.length, truncated: false };
    }
    async getFinancialSummary() {
        return {
            totalGrossAmount: 0,
            totalCommissionAmount: 0,
            totalProviderEarnings: 0,
            totalRefundedAmount: 0,
            totalAllocations: 0,
        };
    }
    async getTopProviders() {
        return { items: [], total: 0, page: 1, totalPages: 1 };
    }
    async getTopProvidersForReport() {
        return { items: [], total: 0, truncated: false };
    }
}

class InMemoryWebhookEventRepository implements IWebhookEventRepository {
    private items = new Map<string, WebhookEvent>();
    async create(data: Omit<WebhookEvent, "id">) {
        const saved: WebhookEvent = { ...data, id: `wh_${this.items.size + 1}` };
        this.items.set(data.eventId, saved);
        return saved;
    }
    async findByEventId(eventId: string) {
        return this.items.get(eventId) ?? null;
    }
}

class MockRazorpayGateway implements IRazorpayGateway {
    private orderSeq = 1;
    public paymentsByOrderId = new Map<string, RazorpayPaymentDetails>();
    public rejectSignature = false;
    public rejectWebhookSignature = false;

    async createOrder(amountInPaise: number, currency: string, receipt: string) {
        const id = `rzp_order_${this.orderSeq++}`;
        this.paymentsByOrderId.set(id, {
            id: `rzp_pay_${this.orderSeq}`,
            order_id: id,
            amount: amountInPaise,
            currency,
            status: "captured",
            method: "upi",
            captured: true,
        });
        return { id, amount: amountInPaise, currency, receipt, status: "created" };
    }
    verifyPaymentSignature() {
        return !this.rejectSignature;
    }
    verifyWebhookSignature() {
        return !this.rejectWebhookSignature;
    }
    async fetchPayment(paymentId: string): Promise<RazorpayPaymentDetails> {
        for (const p of this.paymentsByOrderId.values()) {
            if (p.id === paymentId) return p;
        }
        throw new Error(`Mock payment ${paymentId} not found`);
    }
    async createRefund(paymentId: string, amountInPaise = 0) {
        return { id: "rfnd_1", payment_id: paymentId, amount: amountInPaise, status: "processed", currency: "INR" };
    }
}

function buildHarness() {
    const categoryRepo = new InMemoryCategoryRepository();
    const providerRepo = new InMemoryProviderRepository();
    const providerServiceRepo = new InMemoryProviderServiceRepository();
    const serviceRequestRepo = new InMemoryServiceRequestRepository();
    const quoteRepo = new InMemoryQuoteRepository();
    const orderRepo = new InMemoryOrderRepository();
    const paymentRepo = new InMemoryPaymentRepository();
    const walletRepo = new InMemoryWalletRepository();
    const walletTxRepo = new InMemoryWalletTransactionRepository();
    const ledgerRepo = new InMemoryCommissionLedgerRepository();
    const webhookRepo = new InMemoryWebhookEventRepository();
    const gateway = new MockRazorpayGateway();

    const createCategory = new CreateCategoryUsecase(categoryRepo);
    const updateCategory = new UpdateCategoryUsecase(categoryRepo);
    const updateProvider = new UpdateProviderUsecase(providerRepo, categoryRepo);
    const createProviderService = new CreateProviderServiceUsecase(providerServiceRepo, providerRepo);
    const createServiceRequest = new CreateServiceRequestUseCase(serviceRequestRepo, providerRepo, noopEventBus);
    const createQuote = new CreateQuoteUseCase(quoteRepo, serviceRequestRepo, providerRepo, noopEventBus);
    const createOrder = new CreateOrderUseCase(
        orderRepo as unknown as OrderRepository,
        quoteRepo,
        serviceRequestRepo,
        noopEventBus,
        providerRepo
    );
    const submitDiagnosis = new SubmitDiagnosisUseCase(
        orderRepo as unknown as OrderRepository,
        noopEventBus,
        providerRepo
    );
    const submitEstimate = new SubmitRepairEstimateUseCase(
        orderRepo as unknown as OrderRepository,
        noopEventBus,
        providerRepo,
        categoryRepo
    );
    const estimateDecision = new CustomerEstimateDecisionUseCase(
        orderRepo as unknown as OrderRepository,
        serviceRequestRepo,
        noopEventBus
    );
    const completeRepair = new CompleteRepairUseCase(
        orderRepo as unknown as OrderRepository,
        noopEventBus,
        providerRepo
    );
    const processOrderPayment = new ProcessOrderPaymentUseCase(
        orderRepo as unknown as OrderRepository,
        serviceRequestRepo,
        noopEventBus
    );
    const distributePayment = new DistributeOrderPaymentUseCase(
        ledgerRepo,
        orderRepo as unknown as OrderRepository,
        walletRepo,
        walletTxRepo,
        serviceRequestRepo,
        categoryRepo,
        providerRepo,
        quoteRepo,
        paymentRepo,
        noopEventBus
    );
    const createWalletTx = new CreateWalletTransactionUseCase(walletRepo, walletTxRepo, noopEventBus);
    const initiatePayment = new InitiatePaymentUseCase(
        paymentRepo,
        gateway,
        orderRepo as unknown as OrderRepository,
        walletRepo,
        categoryRepo,
        serviceRequestRepo,
        providerRepo,
        quoteRepo
    );
    const verifyPayment = new VerifyPaymentUseCase(
        paymentRepo,
        gateway,
        processOrderPayment,
        createWalletTx,
        distributePayment
    );
    const processWebhook = new ProcessWebhookUseCase(
        paymentRepo,
        webhookRepo,
        gateway,
        processOrderPayment,
        createWalletTx,
        distributePayment
    );
    const payWithWallet = new PayOrderWithWalletUseCase(
        orderRepo as unknown as OrderRepository,
        walletRepo,
        walletTxRepo,
        paymentRepo,
        distributePayment,
        processOrderPayment,
        categoryRepo,
        serviceRequestRepo,
        providerRepo,
        quoteRepo
    );

    return {
        categoryRepo,
        providerRepo,
        serviceRequestRepo,
        quoteRepo,
        orderRepo,
        paymentRepo,
        walletRepo,
        walletTxRepo,
        ledgerRepo,
        gateway,
        createCategory,
        updateCategory,
        updateProvider,
        createProviderService,
        createServiceRequest,
        createQuote,
        createOrder,
        submitDiagnosis,
        submitEstimate,
        estimateDecision,
        completeRepair,
        processOrderPayment,
        distributePayment,
        initiatePayment,
        verifyPayment,
        processWebhook,
        payWithWallet,
    };
}

const sampleAddress = {
    houseName: "12B",
    area: "Indiranagar",
    city: "Bengaluru",
    state: "Karnataka",
    pincode: "560038",
    coordinates: { type: "Point" as const, coordinates: [77.64, 12.97] as [number, number] },
};

describe("Provider Travel Fees & Conditional Diagnostic Fees End-to-End Suite", () => {
    test("1. Category boundaries & Provider configuration validation + ownership authorization", async () => {
        const h = buildHarness();

        await assert.rejects(
            h.createCategory.execute({
                name: "Invalid",
                description: "Bad bounds",
                commissionPercentage: 10,
                slug: "invalid",
                icon: "wrench",
                minTravelFee: 500,
                maxTravelFee: 200,
            }),
            /cannot exceed/i
        );

        const category = await h.createCategory.execute({
            name: "Laptop Repair",
            description: "Hardware diagnostics and repair",
            commissionPercentage: 10,
            slug: "laptop-repair",
            icon: "laptop",
            minTravelFee: 100,
            maxTravelFee: 600,
            minDiagnosticFee: 150,
            maxDiagnosticFee: 800,
        });

        const provider = await h.providerRepo.save(
            new Provider(
                "prov_user_1",
                "FixIt Pro",
                "Raj",
                "9876543210",
                "raj@fixit.com",
                category.id!,
                {
                    address: { street: "MG Road", city: "Bengaluru", district: "BLR", state: "KA", pincode: "560001" },
                    coordinates: { type: "Point", coordinates: [77.6, 12.97] },
                },
                15,
                ProviderStatus.ACTIVE
            )
        );

        // Unauthorized actor cannot configure another provider
        await assert.rejects(
            h.updateProvider.execute({
                id: provider.id!,
                actorUserId: "other_user",
                updateData: { offersOnsite: true, travelFee: 250, defaultDiagnosticFee: 300 },
            }),
            /Unauthorized/i
        );

        // Enabling onsite without valid travel fee fails
        await assert.rejects(
            h.updateProvider.execute({
                id: provider.id!,
                actorUserId: "prov_user_1",
                updateData: { offersOnsite: true, travelFee: 0 },
            }),
            /greater than ₹0/i
        );

        // Exceeding category maxTravelFee fails
        await assert.rejects(
            h.updateProvider.execute({
                id: provider.id!,
                actorUserId: "prov_user_1",
                updateData: { offersOnsite: true, travelFee: 900 },
            }),
            /between ₹100 and ₹600/i
        );

        // Diagnostic fee below category minDiagnosticFee fails
        await assert.rejects(
            h.updateProvider.execute({
                id: provider.id!,
                actorUserId: "prov_user_1",
                updateData: { offersOnsite: true, travelFee: 250, defaultDiagnosticFee: 50 },
            }),
            /between ₹150 and ₹800/i
        );

        // Offering onSite provider service while offersOnsite=false fails
        await assert.rejects(
            h.createProviderService.execute({
                providerId: provider.id!,
                categoryId: category.id!,
                name: "Onsite Screen Fix",
                description: "Doorstep service",
                onSite: true,
                startingPrice: 999,
                pricingType: PricingType.FLAT_FEE,
            }),
            /enable onsite services/i
        );

        // Valid config succeeds
        const configured = await h.updateProvider.execute({
            id: provider.id!,
            actorUserId: "prov_user_1",
            updateData: { offersOnsite: true, travelFee: 250, defaultDiagnosticFee: 300 },
        });
        assert.strictEqual(configured.offersOnsite, true);
        assert.strictEqual(configured.travelFee, 250);
        assert.strictEqual(configured.defaultDiagnosticFee, 300);

        // Creating onSite service now succeeds
        const svc = await h.createProviderService.execute({
            providerId: provider.id!,
            categoryId: category.id!,
            name: "Onsite Screen Fix",
            description: "Doorstep service",
            onSite: true,
            startingPrice: 999,
            pricingType: PricingType.FLAT_FEE,
        });
        assert.strictEqual(svc.onSite, true);

        // Disabling onsite resets travelFee to 0
        const disabledOnsite = await h.updateProvider.execute({
            id: provider.id!,
            actorUserId: "prov_user_1",
            updateData: { offersOnsite: false, travelFee: 250 },
        });
        assert.strictEqual(disabledOnsite.offersOnsite, false);
        assert.strictEqual(disabledOnsite.travelFee, 0);
    });

    test("2. Non-onsite orders never get a travel fee and reject onsite travel payment", async () => {
        const h = buildHarness();
        const cat = await h.createCategory.execute({
            name: "Phones",
            description: "Phone repair",
            commissionPercentage: 10,
            slug: "phones",
            icon: "phone",
        });
        const prov = await h.providerRepo.save(
            new Provider(
                "prov_user_2",
                "Workshop Only Fix",
                "Sam",
                "9999999999",
                "sam@fix.com",
                cat.id!,
                {
                    address: { street: "1st Main", city: "BLR", district: "BLR", state: "KA", pincode: "560001" },
                    coordinates: { type: "Point", coordinates: [77.6, 12.9] },
                },
                10,
                ProviderStatus.ACTIVE,
                undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
                true,
                300, // Even if provider configures a travel fee
                250
            )
        );

        const req = await h.createServiceRequest.execute({
            userId: "cust_1",
            categoryId: cat.id!,
            providerId: prov.id!,
            address: sampleAddress,
            title: "Drop-off screen repair",
            description: "Cracked screen",
            urgency: ServiceRequestUrgency.NORMAL,
            onSite: false,
            serviceMode: ServiceMode.WORKSHOP,
        });

        const quote = await h.createQuote.execute({
            requestId: req.id!,
            providerId: prov.id!,
            estimatedTotal: 2000,
            laborCost: 500,
            partsCost: 1500,
            estimatedRepairTime: "1 day",
            technicalNotes: "OEM display",
            includeWarrenty: true,
        });

        const order = await h.createOrder.execute({ customerId: "cust_1", quoteId: quote.id! });
        assert.strictEqual(order.serviceMode, ServiceMode.WORKSHOP);
        assert.strictEqual(order.status, OrderStatus.ACCEPTED);
        assert.strictEqual(order.charges?.travel?.applicable, false);
        assert.strictEqual(order.charges?.travel?.amount, 0);
        assert.strictEqual(order.charges?.travel?.paymentStatus, "NOT_REQUIRED");

        await assert.rejects(
            h.initiatePayment.execute("cust_1", {
                purpose: PaymentPurpose.TRAVEL_FEE,
                referenceId: order.id!,
                amount: 300,
            }),
            /only applicable to onsite/i
        );
    });

    test("3. Direct onsite request & quote reject provider without onsite travel fee configured", async () => {
        const h = buildHarness();
        const cat = await h.createCategory.execute({
            name: "AC Repair",
            description: "Cooling",
            commissionPercentage: 10,
            slug: "ac",
            icon: "wind",
        });
        const noOnsiteProv = await h.providerRepo.save(
            new Provider(
                "prov_user_3",
                "Shop Tech",
                "Ali",
                "9111111111",
                "ali@fix.com",
                cat.id!,
                {
                    address: { street: "2nd Cross", city: "BLR", district: "BLR", state: "KA", pincode: "560002" },
                    coordinates: { type: "Point", coordinates: [77.6, 12.9] },
                },
                10,
                ProviderStatus.ACTIVE,
                undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
                false,
                0,
                0
            )
        );

        await assert.rejects(
            h.createServiceRequest.execute({
                userId: "cust_2",
                categoryId: cat.id!,
                providerId: noOnsiteProv.id!,
                address: sampleAddress,
                title: "AC not cooling",
                description: "Needs visit",
                urgency: ServiceRequestUrgency.NORMAL,
                onSite: true,
                serviceMode: ServiceMode.ONSITE,
            }),
            /does not currently offer onsite services/i
        );

        const openOnsiteReq = await h.createServiceRequest.execute({
            userId: "cust_2",
            categoryId: cat.id!,
            address: sampleAddress,
            title: "Open onsite AC issue",
            description: "Looking for visit",
            urgency: ServiceRequestUrgency.NORMAL,
            onSite: true,
            serviceMode: ServiceMode.ONSITE,
        });

        await assert.rejects(
            h.createQuote.execute({
                requestId: openOnsiteReq.id!,
                providerId: noOnsiteProv.id!,
                estimatedTotal: 1500,
                laborCost: 1500,
                partsCost: 0,
                estimatedRepairTime: "2h",
                technicalNotes: "Gas refill",
                includeWarrenty: false,
            }),
            /valid onsite travel fee/i
        );
    });

    test("4. Onsite travel fee snapshot, Razorpay collection, wallet settlement, no duplicate charge, and Scenario A (Approve -> Repair Payment)", async () => {
        const h = buildHarness();
        const cat = await h.createCategory.execute({
            name: "Appliances",
            description: "Home appliances",
            commissionPercentage: 10,
            slug: "appliances",
            icon: "tv",
            minTravelFee: 100,
            maxTravelFee: 1000,
            minDiagnosticFee: 100,
            maxDiagnosticFee: 1000,
        });
        const prov = await h.providerRepo.save(
            new Provider(
                "prov_user_4",
                "HomeFix",
                "Meera",
                "9222222222",
                "meera@fix.com",
                cat.id!,
                {
                    address: { street: "4th Block", city: "BLR", district: "BLR", state: "KA", pincode: "560004" },
                    coordinates: { type: "Point", coordinates: [77.6, 12.9] },
                },
                20,
                ProviderStatus.ACTIVE,
                undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
                true,
                250,
                350
            )
        );
        await h.walletRepo.create({
            userId: "prov_user_4",
            type: WalletType.PROVIDER,
            balance: 0,
            currency: "INR",
            status: WalletStatus.ACTIVE,
        });

        const req = await h.createServiceRequest.execute({
            userId: "cust_4",
            categoryId: cat.id!,
            providerId: prov.id!,
            address: sampleAddress,
            title: "Washing machine vibration",
            description: "Shakes violently on spin",
            urgency: ServiceRequestUrgency.NORMAL,
            onSite: true,
            serviceMode: ServiceMode.ONSITE,
        });
        const quote = await h.createQuote.execute({
            requestId: req.id!,
            providerId: prov.id!,
            estimatedTotal: 1200,
            laborCost: 400,
            partsCost: 800,
            estimatedRepairTime: "2 hours",
            technicalNotes: "Check shock absorbers",
            includeWarrenty: true,
        });
        const order = await h.createOrder.execute({ customerId: "cust_4", quoteId: quote.id! });

        assert.strictEqual(order.status, OrderStatus.TRAVEL_FEE_PENDING);
        assert.strictEqual(order.charges?.travel?.applicable, true);
        assert.strictEqual(order.charges?.travel?.amount, 250);

        // Provider raises their travel fee AFTER booking; existing order snapshot must stay ₹250
        await h.updateProvider.execute({
            id: prov.id!,
            actorUserId: "prov_user_4",
            updateData: { travelFee: 600 },
        });

        // Provider cannot submit diagnosis before travel fee is paid
        await assert.rejects(
            h.submitDiagnosis.execute({
                orderId: order.id!,
                providerUserId: "prov_user_4",
                summary: "Checked",
                identifiedIssues: ["Damper worn"],
            }),
            /onsite travel fee/i
        );

        // Customer pays travel fee via Razorpay (tampered client amount ignored)
        const initTravel = await h.initiatePayment.execute("cust_4", {
            purpose: PaymentPurpose.TRAVEL_FEE,
            referenceId: order.id!,
            amount: 1,
        });
        assert.strictEqual(initTravel.amount, 250);

        const rzpTravel = h.gateway.paymentsByOrderId.get(initTravel.razorpayOrderId)!;
        const verifiedTravel = await h.verifyPayment.execute("cust_4", {
            razorpayOrderId: initTravel.razorpayOrderId,
            razorpayPaymentId: rzpTravel.id,
            razorpaySignature: "valid_sig",
        });
        assert.strictEqual(verifiedTravel.success, true);

        const orderAfterTravel = await h.orderRepo.findById(order.id!);
        assert.strictEqual(orderAfterTravel!.status, OrderStatus.ACCEPTED);
        assert.strictEqual(orderAfterTravel!.charges!.travel.paymentStatus, "PAID");
        assert.strictEqual(orderAfterTravel!.charges!.travel.amount, 250);

        // Provider wallet credited 250 - 10% commission = 225
        const provWalletAfterTravel = await h.walletRepo.findByUserAndType("prov_user_4", WalletType.PROVIDER);
        assert.strictEqual(provWalletAfterTravel!.balance, 225);

        // Duplicate travel fee payment attempt blocked
        await assert.rejects(
            h.initiatePayment.execute("cust_4", {
                purpose: PaymentPurpose.TRAVEL_FEE,
                referenceId: order.id!,
            }),
            /already been paid/i
        );
        await assert.rejects(
            h.payWithWallet.execute({
                orderId: order.id!,
                userId: "cust_4",
                purpose: PaymentPurpose.TRAVEL_FEE,
            }),
            /already been paid/i
        );

        // Submit estimate WITH diagnosis performed (Scenario A: customer APPROVES -> no separate diagnostic/travel fee)
        await h.submitEstimate.execute({
            orderId: order.id!,
            providerUserId: "prov_user_4",
            items: [
                { title: "Damper Kit", amount: 800, type: "PARTS" },
                { title: "Installation", amount: 400, type: "LABOUR" },
            ],
            laborCost: 400,
            partsCost: 800,
            totalAmount: 1200,
            diagnosticPerformed: true,
            diagnosticWorkDescription: "Tested drum bearing and damper resistance under spin load",
        });

        const approved = await h.estimateDecision.execute({
            orderId: order.id!,
            customerId: "cust_4",
            action: "APPROVE",
        });
        assert.strictEqual(approved.status, OrderStatus.REPAIR_IN_PROGRESS);
        assert.strictEqual(approved.charges?.diagnostic?.status, "NOT_REQUIRED");

        await h.completeRepair.execute({
            orderId: order.id!,
            providerUserId: "prov_user_4",
            notes: "Replaced dampers",
        });

        // Customer pays final repair bill (total 1200, travel fee & diagnostic fee NOT charged again)
        const initRepair = await h.initiatePayment.execute("cust_4", {
            purpose: PaymentPurpose.ORDER_PAYMENT,
            referenceId: order.id!,
        });
        assert.strictEqual(initRepair.amount, 1200);

        const rzpRepair = h.gateway.paymentsByOrderId.get(initRepair.razorpayOrderId)!;
        await h.verifyPayment.execute("cust_4", {
            razorpayOrderId: initRepair.razorpayOrderId,
            razorpayPaymentId: rzpRepair.id,
            razorpaySignature: "valid_sig",
        });

        const completedOrder = await h.orderRepo.findById(order.id!);
        assert.strictEqual(completedOrder!.status, OrderStatus.COMPLETED);
        // Compound ledger index allows both TRAVEL_FEE and ORDER_PAYMENT for the same order
        assert.strictEqual(h.ledgerRepo.items.length, 2);
        assert.ok(h.ledgerRepo.items.some((l) => l.orderId === order.id && l.chargeType === "TRAVEL_FEE"));
        assert.ok(h.ledgerRepo.items.some((l) => l.orderId === order.id && l.chargeType === "ORDER_PAYMENT"));
    });

    test("5. Scenario C: Customer rejects estimate when NO diagnosis performed -> immediate CLOSED_WITHOUT_REPAIR with zero fee & zero transaction", async () => {
        const h = buildHarness();
        const cat = await h.createCategory.execute({
            name: "Laptop",
            description: "Laptops",
            commissionPercentage: 10,
            slug: "laptop",
            icon: "laptop",
        });
        const prov = await h.providerRepo.save(
            new Provider(
                "prov_user_5",
                "QuickLook",
                "Vikram",
                "9333333333",
                "v@fix.com",
                cat.id!,
                {
                    address: { street: "Indiranagar", city: "BLR", district: "BLR", state: "KA", pincode: "560038" },
                    coordinates: { type: "Point", coordinates: [77.64, 12.97] },
                },
                15,
                ProviderStatus.ACTIVE,
                undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
                true,
                199,
                499 // configured default diagnostic fee
            )
        );
        await h.walletRepo.create({
            userId: "prov_user_5",
            type: WalletType.PROVIDER,
            balance: 0,
            currency: "INR",
            status: WalletStatus.ACTIVE,
        });
        await h.walletRepo.create({
            userId: "cust_5",
            type: WalletType.CUSTOMER,
            balance: 5000,
            currency: "INR",
            status: WalletStatus.ACTIVE,
        });

        const req = await h.createServiceRequest.execute({
            userId: "cust_5",
            categoryId: cat.id!,
            providerId: prov.id!,
            address: sampleAddress,
            title: "Loose hinge",
            description: "Visual check needed",
            urgency: ServiceRequestUrgency.NORMAL,
            onSite: true,
            serviceMode: ServiceMode.ONSITE,
        });
        const quote = await h.createQuote.execute({
            requestId: req.id!,
            providerId: prov.id!,
            estimatedTotal: 1500,
            laborCost: 500,
            partsCost: 1000,
            estimatedRepairTime: "1d",
            technicalNotes: "Hinge replacement",
            includeWarrenty: false,
        });
        const order = await h.createOrder.execute({ customerId: "cust_5", quoteId: quote.id! });

        // Pay onsite travel fee using Customer Wallet
        await h.payWithWallet.execute({
            orderId: order.id!,
            userId: "cust_5",
            purpose: PaymentPurpose.TRAVEL_FEE,
        });

        // Provider selects Option 1: Inspection Only (even if passing diagnosticFee: 499 in payload, backend forces ₹0!)
        const withEstimate = await h.submitEstimate.execute({
            orderId: order.id!,
            providerUserId: "prov_user_5",
            items: [{ title: "Full Chassis Replacement", amount: 3000 }],
            laborCost: 1000,
            partsCost: 2000,
            totalAmount: 3000,
            diagnosticPerformed: false,
            diagnosticFee: 499,
        });
        assert.strictEqual(withEstimate.charges?.diagnostic?.performed, false);
        assert.strictEqual(withEstimate.charges?.diagnostic?.fee, 0);
        assert.strictEqual(withEstimate.charges?.diagnostic?.status, "NOT_REQUIRED");

        // Customer rejects estimate -> closed immediately without diagnostic fee payment
        const paymentCountBefore = (await h.paymentRepo.findByReferenceId(order.id!)).length;
        const walletTxCountBefore = h.walletTxRepo.items.length;

        const declined = await h.estimateDecision.execute({
            orderId: order.id!,
            customerId: "cust_5",
            action: "DECLINE",
            rejectionReason: "Too pricey for an old laptop",
        });

        assert.strictEqual(declined.status, OrderStatus.CLOSED_WITHOUT_REPAIR);
        assert.strictEqual(declined.charges?.travel?.paymentStatus, "PAID");
        assert.strictEqual(declined.charges?.travel?.amount, 199);

        const reqAfter = await h.serviceRequestRepo.findById(req.id!);
        assert.strictEqual(reqAfter!.status, ServiceRequestStatus.CANCELLED);

        // Zero new Payment or WalletTransaction records created for ₹0 inspection
        assert.strictEqual((await h.paymentRepo.findByReferenceId(order.id!)).length, paymentCountBefore);
        assert.strictEqual(h.walletTxRepo.items.length, walletTxCountBefore);
    });

    test("6. Scenario B & AI Escalation: Diagnostic fee snapshot immutability, failed verification retry, webhook idempotency, and AI-escalated shared order lifecycle", async () => {
        const h = buildHarness();
        const cat = await h.createCategory.execute({
            name: "Refrigerator",
            description: "Cooling appliances",
            commissionPercentage: 10,
            slug: "fridge",
            icon: "snowflake",
            minTravelFee: 100,
            maxTravelFee: 500,
            minDiagnosticFee: 200,
            maxDiagnosticFee: 600,
        });
        const prov = await h.providerRepo.save(
            new Provider(
                "prov_user_6",
                "FrostCare",
                "Neha",
                "9444444444",
                "neha@fix.com",
                cat.id!,
                {
                    address: { street: "Koramangala", city: "BLR", district: "BLR", state: "KA", pincode: "560034" },
                    coordinates: { type: "Point", coordinates: [77.62, 12.93] },
                },
                20,
                ProviderStatus.ACTIVE,
                undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
                true,
                200,
                350
            )
        );
        await h.walletRepo.create({
            userId: "prov_user_6",
            type: WalletType.PROVIDER,
            balance: 0,
            currency: "INR",
            status: WalletStatus.ACTIVE,
        });

        // Escalate via AI Troubleshooting (must feed exact same CreateServiceRequestUseCase -> Quote -> Order lifecycle)
        const conversations = new Map<string, TroubleshootingConversation>();
        const convRepo: ITroubleshootingConversationRepository = {
            findBySessionId: async (sid) => conversations.get(sid) ?? null,
            findSummariesByUserId: async () => [],
            appendTurn: async () => { throw new Error("Not used"); },
            updateDraft: async () => null,
            acquireSubmissionLock: async (sid, uid) => {
                const c = conversations.get(sid);
                if (!c || c.userId !== uid || c.submissionStatus === "SUBMITTED") return null;
                const locked: TroubleshootingConversation = { ...c, submissionStatus: "SUBMITTING" };
                conversations.set(sid, locked);
                return locked;
            },
            markSubmitted: async (input) => {
                const c = conversations.get(input.sessionId)!;
                const done: TroubleshootingConversation = {
                    ...c,
                    submissionStatus: "SUBMITTED",
                    serviceRequestId: input.serviceRequestId,
                };
                conversations.set(input.sessionId, done);
                return done;
            },
            releaseSubmissionLock: async () => {},
        };

        conversations.set("sess_ai_1", {
            id: "conv_1",
            sessionId: "sess_ai_1",
            userId: "cust_6",
            title: "Fridge not cooling",
            isResolved: false,
            isEscalated: true,
            lastAction: "ESCALATE",
            submissionStatus: "NONE",
            serviceRequestId: null,
            submittedAt: null,
            draftFormState: null,
            serviceRequestDraft: {
                title: "Fridge not cooling",
                description: "Relay clicks every 2 minutes",
                categoryId: cat.id!,
                categoryName: cat.name,
                productBrand: "LG",
                productModel: "GL-292",
            },
            messages: [
                {
                    role: "assistant",
                    content: "Please unplug for 10 mins and check condenser fan.",
                    timestamp: new Date(),
                },
            ],
            createdAt: new Date(),
            updatedAt: new Date(),
        });

        const submitAi = new SubmitTroubleshootingServiceRequestUsecase(convRepo, h.categoryRepo, h.createServiceRequest);
        const escalated = await submitAi.execute({
            sessionId: "sess_ai_1",
            userId: "cust_6",
            title: "Fridge not cooling",
            description: "Relay clicks every 2 minutes",
            categoryId: cat.id!,
            address: sampleAddress,
            urgency: ServiceRequestUrgency.HIGH,
            serviceMode: ServiceMode.ONSITE,
        });

        const quote = await h.createQuote.execute({
            requestId: escalated.serviceRequest.id!,
            providerId: prov.id!,
            estimatedTotal: 2500,
            laborCost: 500,
            partsCost: 2000,
            estimatedRepairTime: "3 hours",
            technicalNotes: "Inspect starter relay and compressor",
            includeWarrenty: true,
        });
        const order = await h.createOrder.execute({ customerId: "cust_6", quoteId: quote.id! });

        // Pay onsite travel fee ₹200
        const initTravel = await h.initiatePayment.execute("cust_6", {
            purpose: PaymentPurpose.TRAVEL_FEE,
            referenceId: order.id!,
        });
        const rzpTravel = h.gateway.paymentsByOrderId.get(initTravel.razorpayOrderId)!;
        await h.verifyPayment.execute("cust_6", {
            razorpayOrderId: initTravel.razorpayOrderId,
            razorpayPaymentId: rzpTravel.id,
            razorpaySignature: "valid_sig",
        });

        // Missing diagnosticWorkDescription when diagnosticPerformed=true must fail
        await assert.rejects(
            h.submitEstimate.execute({
                orderId: order.id!,
                providerUserId: "prov_user_6",
                items: [{ title: "Compressor Replacement", amount: 4500 }],
                laborCost: 1000,
                partsCost: 3500,
                totalAmount: 4500,
                diagnosticPerformed: true,
                diagnosticWorkDescription: "   ",
            }),
            /work description is required/i
        );

        // Submit estimate with diagnosticPerformed=true -> uses configured defaultDiagnosticFee (₹350)
        const withEstimate = await h.submitEstimate.execute({
            orderId: order.id!,
            providerUserId: "prov_user_6",
            items: [{ title: "Compressor Replacement", amount: 4500 }],
            laborCost: 1000,
            partsCost: 3500,
            totalAmount: 4500,
            diagnosticPerformed: true,
            diagnosticWorkDescription: "Tested relay continuity and compressor winding resistance with clamp meter",
        });
        assert.strictEqual(withEstimate.status, OrderStatus.ESTIMATE_PENDING_APPROVAL);
        assert.strictEqual(withEstimate.charges?.diagnostic?.fee, 350);

        // Re-submitting / mutating estimate is blocked
        await assert.rejects(
            h.submitEstimate.execute({
                orderId: order.id!,
                providerUserId: "prov_user_6",
                items: [{ title: "Higher", amount: 5000 }],
                laborCost: 1000,
                partsCost: 4000,
                totalAmount: 5000,
                diagnosticPerformed: true,
                diagnosticFee: 550,
                diagnosticWorkDescription: "Changed mind",
            }),
            /cannot be submitted or modified/i
        );

        // Provider raises future defaultDiagnosticFee to ₹590 -> must NOT affect existing order snapshot!
        await h.updateProvider.execute({
            id: prov.id!,
            actorUserId: "prov_user_6",
            updateData: { defaultDiagnosticFee: 590 },
        });

        // Customer rejects estimate -> transitions to DIAGNOSTIC_FEE_PENDING (NOT closed yet!)
        const declined = await h.estimateDecision.execute({
            orderId: order.id!,
            customerId: "cust_6",
            action: "DECLINE",
            rejectionReason: "Buying new fridge instead",
        });
        assert.strictEqual(declined.status, OrderStatus.DIAGNOSTIC_FEE_PENDING);
        assert.strictEqual(declined.charges?.diagnostic?.fee, 350);

        const reqMid = await h.serviceRequestRepo.findById(escalated.serviceRequest.id!);
        assert.notStrictEqual(reqMid!.status, ServiceRequestStatus.CANCELLED);

        // Initiate diagnostic payment -> still uses immutable ₹350 snapshot, NOT ₹590
        const initDiag1 = await h.initiatePayment.execute("cust_6", {
            purpose: PaymentPurpose.DIAGNOSTIC_FEE,
            referenceId: order.id!,
        });
        assert.strictEqual(initDiag1.amount, 350);

        // Simulate failed verification -> payment FAILED, order remains DIAGNOSTIC_FEE_PENDING for retry
        h.gateway.rejectSignature = true;
        await assert.rejects(
            h.verifyPayment.execute("cust_6", {
                razorpayOrderId: initDiag1.razorpayOrderId,
                razorpayPaymentId: "rzp_bad",
                razorpaySignature: "bad_sig",
            }),
            /Invalid payment signature/i
        );
        h.gateway.rejectSignature = false;

        const orderStillPending = await h.orderRepo.findById(order.id!);
        assert.strictEqual(orderStillPending!.status, OrderStatus.DIAGNOSTIC_FEE_PENDING);

        // Retry initiates a fresh payment order & succeeds via VerifyPaymentUseCase
        const initDiag2 = await h.initiatePayment.execute("cust_6", {
            purpose: PaymentPurpose.DIAGNOSTIC_FEE,
            referenceId: order.id!,
        });
        const rzpDiag2 = h.gateway.paymentsByOrderId.get(initDiag2.razorpayOrderId)!;

        const verifiedDiag = await h.verifyPayment.execute("cust_6", {
            razorpayOrderId: initDiag2.razorpayOrderId,
            razorpayPaymentId: rzpDiag2.id,
            razorpaySignature: "valid_sig",
        });
        assert.strictEqual(verifiedDiag.success, true);

        const closedOrder = await h.orderRepo.findById(order.id!);
        assert.strictEqual(closedOrder!.status, OrderStatus.CLOSED_WITHOUT_REPAIR);
        assert.strictEqual(closedOrder!.charges?.diagnostic?.status, "PAID");

        const reqClosed = await h.serviceRequestRepo.findById(escalated.serviceRequest.id!);
        assert.strictEqual(reqClosed!.status, ServiceRequestStatus.CANCELLED);

        // Provider wallet = net travel (200 - 10% = 180) + net diagnostic (350 - 10% = 315) = 495
        const provWalletFinal = await h.walletRepo.findByUserAndType("prov_user_6", WalletType.PROVIDER);
        assert.strictEqual(provWalletFinal!.balance, 495);

        // Duplicate webhook for the already-settled diagnostic fee must be idempotent (no double credit!)
        const whRes1 = await h.processWebhook.execute("{}", "wh_sig", {
            event_id: "evt_diag_1",
            event: "payment.captured",
            payload: {
                payment: {
                    entity: {
                        id: rzpDiag2.id,
                        order_id: initDiag2.razorpayOrderId,
                        method: "upi",
                    },
                },
            },
        });
        assert.strictEqual(whRes1.processed, true);

        const whRes2 = await h.processWebhook.execute("{}", "wh_sig", {
            event_id: "evt_diag_1",
            event: "payment.captured",
            payload: {
                payment: {
                    entity: {
                        id: rzpDiag2.id,
                        order_id: initDiag2.razorpayOrderId,
                        method: "upi",
                    },
                },
            },
        });
        assert.strictEqual(whRes2.processed, false);

        const provWalletAfterWebhook = await h.walletRepo.findByUserAndType("prov_user_6", WalletType.PROVIDER);
        assert.strictEqual(provWalletAfterWebhook!.balance, 495);
        assert.strictEqual(h.ledgerRepo.items.length, 2); // TRAVEL_FEE + DIAGNOSTIC_FEE
    });

    test("7. Provider ID canonicalization across Quote -> Order and legacy User._id fallback", async () => {
        const h = buildHarness();
        const cat = await h.createCategory.execute({
            name: "Audio",
            description: "Speakers & Amps",
            commissionPercentage: 10,
            slug: "audio",
            icon: "speaker",
        });
        const prov = await h.providerRepo.save(
            new Provider(
                "prov_user_7",
                "SoundLab",
                "Kiran",
                "9555555555",
                "k@soundlab.com",
                cat.id!,
                {
                    address: { street: "5th Main", city: "BLR", district: "BLR", state: "KA", pincode: "560005" },
                    coordinates: { type: "Point", coordinates: [77.6, 12.9] },
                },
                15,
                ProviderStatus.ACTIVE,
                undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined,
                true,
                150,
                250
            )
        );
        await h.walletRepo.create({
            userId: "prov_user_7",
            type: WalletType.PROVIDER,
            balance: 0,
            currency: "INR",
            status: WalletStatus.ACTIVE,
        });

        // 1. QuoteController.create prefers req.provider.id over req.user.id
        let capturedControllerProviderId: string | undefined;
        const quoteController = new QuoteController(
            {
                execute: async (dto: any) => {
                    capturedControllerProviderId = dto.providerId;
                    return { id: "q_ctrl" } as any;
                },
            } as any,
            {} as any,
            {} as any,
            {} as any,
            {} as any
        );
        await quoteController.create(
            {
                user: { id: "prov_user_7" },
                provider: { id: prov.id! },
                body: { requestId: "req_1" },
            } as any,
            { status: () => ({ json: () => {} }) } as any,
            () => {}
        );
        assert.strictEqual(capturedControllerProviderId, prov.id);

        // 2. CreateQuoteUseCase normalizes User._id -> canonical Provider._id
        const reqWorkshop = await h.createServiceRequest.execute({
            userId: "cust_7",
            categoryId: cat.id!,
            providerId: prov.id!,
            address: sampleAddress,
            title: "Amp repair",
            description: "No output on right channel",
            urgency: ServiceRequestUrgency.NORMAL,
            onSite: false,
            serviceMode: ServiceMode.WORKSHOP,
        });
        const normalizedQuote = await h.createQuote.execute({
            requestId: reqWorkshop.id!,
            providerId: "prov_user_7", // User._id passed instead of Provider._id
            estimatedTotal: 1000,
            laborCost: 400,
            partsCost: 600,
            estimatedRepairTime: "1 day",
            technicalNotes: "Replace output transistor",
            includeWarrenty: false,
        });
        assert.strictEqual(normalizedQuote.providerId, prov.id);

        // 3. CreateOrderUseCase normalizes legacy Quote storing User._id -> canonical Provider._id (WORKSHOP)
        const legacyWorkshopQuote = await h.quoteRepo.create(
            new Quote(
                reqWorkshop.id!,
                "prov_user_7", // legacy User._id
                1000,
                400,
                600,
                "1 day",
                "Legacy quote",
                QuoteStatus.PENDING,
                false
            )
        );
        const editQuoteUseCase = new EditQuoteUseCase(h.quoteRepo, h.serviceRequestRepo, noopEventBus, h.providerRepo);
        const editedLegacyQuote = await editQuoteUseCase.execute({
            id: legacyWorkshopQuote.id!,
            providerId: prov.id!, // Controller now passes Provider._id
            estimatedTotal: 1100,
            laborCost: 500,
            partsCost: 600,
        });
        assert.strictEqual(editedLegacyQuote.estimatedTotal, 1100);

        const reqWorkshop2 = await h.createServiceRequest.execute({
            userId: "cust_7b",
            categoryId: cat.id!,
            address: sampleAddress,
            title: "Mixer repair",
            description: "Fader crackle",
            urgency: ServiceRequestUrgency.NORMAL,
            onSite: false,
            serviceMode: ServiceMode.WORKSHOP,
        });
        const legacyQuote2 = await h.quoteRepo.create(
            new Quote(
                reqWorkshop2.id!,
                "prov_user_7",
                1200,
                400,
                800,
                "1 day",
                "Clean faders",
                QuoteStatus.PENDING,
                false
            )
        );
        const workshopOrder = await h.createOrder.execute({
            customerId: "cust_7b",
            quoteId: legacyQuote2.id!,
        });
        assert.strictEqual(workshopOrder.providerId, prov.id);

        // 4. DistributeOrderPaymentUseCase & OrderCommissionResolver resolve legacy unpopulated User._id orders
        const legacyOrder = await h.orderRepo.create({
            orderNumber: "REP-LEG-1",
            requestId: reqWorkshop2.id!,
            quoteId: legacyQuote2.id!,
            providerId: "prov_user_7", // legacy User._id
            customerId: "cust_7b",
            serviceMode: ServiceMode.WORKSHOP,
            initialQuoteAmount: 1000,
            finalAmount: 1000,
            isAmountRevised: false,
            status: OrderStatus.WAITING_FOR_PAYMENT,
            workStage: "TESTING" as any,
            repairEstimate: {
                items: [
                    { title: "Parts", amount: 600, type: "PARTS" },
                    { title: "Labour", amount: 400, type: "SERVICE" },
                ],
                partsCost: 600,
                laborCost: 400,
                totalAmount: 1000,
                status: "APPROVED",
            },
        });
        const distributed = await h.distributePayment.execute({
            orderId: legacyOrder.id!,
            paymentMethod: "WALLET",
            chargeType: "ORDER_PAYMENT",
        });
        assert.strictEqual(distributed.ledger.providerId, prov.id);
        assert.strictEqual(distributed.ledger.providerUserId, "prov_user_7");
        assert.strictEqual(distributed.commissionAmount, 70); // 5% of 600 + 10% of 400
        assert.strictEqual(distributed.providerEarnings, 930);

        // 5. Truly missing providerId still rejects with expected message
        const missingProvOrder = await h.orderRepo.create({
            orderNumber: "REP-MISS-1",
            requestId: reqWorkshop2.id!,
            quoteId: legacyQuote2.id!,
            providerId: "" as any,
            customerId: "cust_7b",
            serviceMode: ServiceMode.WORKSHOP,
            initialQuoteAmount: 500,
            finalAmount: 500,
            isAmountRevised: false,
            status: OrderStatus.WAITING_FOR_PAYMENT,
            workStage: "TESTING" as any,
        });
        await assert.rejects(
            h.distributePayment.execute({
                orderId: missingProvOrder.id!,
                paymentMethod: "WALLET",
            }),
            /Order is missing provider reference/
        );
    });
});
