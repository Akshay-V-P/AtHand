import { ProviderRepository } from "../provider/infrastructure/database/repositories/ProviderRepository";
import { ServiceRequestRepository } from "./infrastructure/database/repositories/ServiceRequestRepository";
import { CreateServiceRequestUseCase } from "./application/usecases/CreateServiceRequestUseCase";
import { UpdateServiceRequestUseCase } from "./application/usecases/UpdateServiceRequestUseCase";
import { CancelServiceRequestUseCase } from "./application/usecases/CancelServiceRequestUseCase";
import { GetServiceRequestUseCase } from "./application/usecases/GetServiceRequestUseCase";
import { GetUserServiceRequestsUseCase } from "./application/usecases/GetUserServiceRequestsUseCase";
import { GetNearbyServiceRequestsUseCase } from "./application/usecases/GetNearbyServiceRequestsUseCase";

import { CreateServiceRequestController } from "./presentation/controllers/CreateServiceRequestController";
import { UpdateServiceRequestController } from "./presentation/controllers/UpdateServiceRequestController";
import { CancelServiceRequestController } from "./presentation/controllers/CancelServiceRequestController";
import { GetServiceRequestController } from "./presentation/controllers/GetServiceRequestController";
import { GetServiceRequestsController } from "./presentation/controllers/GetServiceRequestsController";
import { GetNearbyServiceRequestsController } from "./presentation/controllers/GetNearbyServiceRequestsController";

import { createServiceRequestRoutes } from "./presentation/routes/serviceRequestRoutes";
import { eventBus } from "../../shared/events";

const serviceRequestRepository = new ServiceRequestRepository();
const providerRepository = new ProviderRepository();

const createServiceRequestUseCase = new CreateServiceRequestUseCase(serviceRequestRepository, providerRepository, eventBus);
const updateServiceRequestUseCase = new UpdateServiceRequestUseCase(serviceRequestRepository, eventBus);
const cancelServiceRequestUseCase = new CancelServiceRequestUseCase(serviceRequestRepository, eventBus);
const getServiceRequestUseCase = new GetServiceRequestUseCase(serviceRequestRepository, providerRepository);
const getUserServiceRequestsUseCase = new GetUserServiceRequestsUseCase(serviceRequestRepository);
const getNearbyServiceRequestsUseCase = new GetNearbyServiceRequestsUseCase(serviceRequestRepository, providerRepository);

const createController = new CreateServiceRequestController(createServiceRequestUseCase);
const updateController = new UpdateServiceRequestController(updateServiceRequestUseCase);
const cancelController = new CancelServiceRequestController(cancelServiceRequestUseCase);
const getServiceRequestController = new GetServiceRequestController(getServiceRequestUseCase);
const getServiceRequestsController = new GetServiceRequestsController(getUserServiceRequestsUseCase);
const getNearbyServiceRequestsController = new GetNearbyServiceRequestsController(getNearbyServiceRequestsUseCase);

const serviceRequestControllers = {
    createController,
    updateController,
    cancelController,
    getServiceRequestController,
    getServiceRequestsController,
    getNearbyServiceRequestsController
};

export { serviceRequestRepository, createServiceRequestUseCase };
export type ServiceRequestControllerType = typeof serviceRequestControllers;
export const serviceRequestRoutes = createServiceRequestRoutes(serviceRequestControllers);
