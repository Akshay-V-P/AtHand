import { ProviderRepository } from "../provider/infrastructure/database/repositories/ProviderRepository";
import { ServiceRequestRepository } from "./infrastructure/database/repositories/ServiceRequestRepository";
import { CreateServiceRequestUseCase } from "./application/usecases/CreateServiceRequestUseCase";
import { UpdateServiceRequestUseCase } from "./application/usecases/UpdateServiceRequestUseCase";
import { CancelServiceRequestUseCase } from "./application/usecases/CancelServiceRequestUseCase";
import { GetServiceRequestUseCase } from "./application/usecases/GetServiceRequestUseCase";
import { GetUserServiceRequestsUseCase } from "./application/usecases/GetUserServiceRequestsUseCase";
import { GetNearbyServiceRequestsUseCase } from "./application/usecases/GetNearbyServiceRequestsUseCase";

import { ServiceRequestController } from "./presentation/controllers/ServiceRequestController";
import { createServiceRequestRoutes } from "./presentation/routes/serviceRequestRoutes";
import { authMiddleware, activeProviderMiddleware } from "../auth/container";
import { eventBus } from "../../shared/events";

const serviceRequestRepository = new ServiceRequestRepository();
const providerRepository = new ProviderRepository();

const createServiceRequestUseCase = new CreateServiceRequestUseCase(serviceRequestRepository, providerRepository, eventBus);
const updateServiceRequestUseCase = new UpdateServiceRequestUseCase(serviceRequestRepository, eventBus);
const cancelServiceRequestUseCase = new CancelServiceRequestUseCase(serviceRequestRepository, eventBus);
const getServiceRequestUseCase = new GetServiceRequestUseCase(serviceRequestRepository, providerRepository);
const getUserServiceRequestsUseCase = new GetUserServiceRequestsUseCase(serviceRequestRepository);
const getNearbyServiceRequestsUseCase = new GetNearbyServiceRequestsUseCase(serviceRequestRepository, providerRepository);

const serviceRequestController = new ServiceRequestController(
    createServiceRequestUseCase,
    updateServiceRequestUseCase,
    cancelServiceRequestUseCase,
    getServiceRequestUseCase,
    getUserServiceRequestsUseCase,
    getNearbyServiceRequestsUseCase
);

export { serviceRequestRepository, createServiceRequestUseCase };
export const serviceRequestRoutes = createServiceRequestRoutes(serviceRequestController, authMiddleware, activeProviderMiddleware);
