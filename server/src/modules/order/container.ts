import { OrderRepository } from "./infrastructure/database/repositories/OrderRepository";
import { CreateOrderUseCase } from "./application/usecases/CreateOrderUseCase";
import { GetOrderUseCase } from "./application/usecases/GetOrderUseCase";
import { SubmitDiagnosisUseCase } from "./application/usecases/SubmitDiagnosisUseCase";
import { SubmitRepairEstimateUseCase } from "./application/usecases/SubmitRepairEstimateUseCase";
import { CustomerEstimateDecisionUseCase } from "./application/usecases/CustomerEstimateDecisionUseCase";
import { CompleteRepairUseCase } from "./application/usecases/CompleteRepairUseCase";
import { ProcessOrderPaymentUseCase } from "./application/usecases/ProcessOrderPaymentUseCase";
import { SubmitOrderReviewUseCase } from "./application/usecases/SubmitOrderReviewUseCase";
import { GetProviderReviewsUseCase } from "./application/usecases/GetProviderReviewsUseCase";
import { ReplyToOrderReviewUseCase } from "./application/usecases/ReplyToOrderReviewUseCase";
import { OrderController } from "./presentation/controllers/OrderController";
import { createOrderRoutes } from "./presentation/order.routes";
import { authMiddleware, activeProviderMiddleware } from "../auth/container";
import { QuoteRepository } from "../quote/infrastructure/database/repositories/QuoteRepository";
import { ServiceRequestRepository } from "../service-request/infrastructure/database/repositories/ServiceRequestRepository";
import { providerRepository } from "../provider/container";
import { categoryRepository } from "../category/container";
import { eventBus } from "../../shared/events";

const orderRepository = new OrderRepository();
const quoteRepository = new QuoteRepository();
const serviceRequestRepository = new ServiceRequestRepository();

const createOrderUseCase = new CreateOrderUseCase(orderRepository, quoteRepository, serviceRequestRepository, eventBus, providerRepository);
const getOrderUseCase = new GetOrderUseCase(orderRepository);
const submitDiagnosisUseCase = new SubmitDiagnosisUseCase(orderRepository, eventBus, providerRepository);
const submitRepairEstimateUseCase = new SubmitRepairEstimateUseCase(orderRepository, eventBus, providerRepository, categoryRepository);
const customerEstimateDecisionUseCase = new CustomerEstimateDecisionUseCase(orderRepository, serviceRequestRepository, eventBus);
const completeRepairUseCase = new CompleteRepairUseCase(orderRepository, eventBus, providerRepository);
const processOrderPaymentUseCase = new ProcessOrderPaymentUseCase(orderRepository, serviceRequestRepository, eventBus);
const submitOrderReviewUseCase = new SubmitOrderReviewUseCase(orderRepository, eventBus);
const getProviderReviewsUseCase = new GetProviderReviewsUseCase(orderRepository);
const replyToOrderReviewUseCase = new ReplyToOrderReviewUseCase(orderRepository, eventBus);

const orderController = new OrderController(
    createOrderUseCase,
    getOrderUseCase,
    submitDiagnosisUseCase,
    submitRepairEstimateUseCase,
    customerEstimateDecisionUseCase,
    completeRepairUseCase,
    processOrderPaymentUseCase,
    submitOrderReviewUseCase,
    getProviderReviewsUseCase,
    replyToOrderReviewUseCase
);

export { orderRepository, processOrderPaymentUseCase };
export const orderRoutes = createOrderRoutes(orderController, authMiddleware, activeProviderMiddleware);
