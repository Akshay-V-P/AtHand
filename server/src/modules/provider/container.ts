import { authMiddleware } from "../auth/container";
import { ProviderServiceRepository } from "../provider-service/infrastructure/database/repositories/ProviderServiceRepository";
import { FetchPublicProvidersUsecase } from "./application/usecases/FetchPublicProvidersUsecase";
import { GetProviderDashboardUseCase } from "./application/usecases/GetProviderDashboardUseCase";
import { GetPublicProviderProfileUsecase } from "./application/usecases/GetPublicProviderProfileUsecase";
import { ProviderRepository } from "./infrastructure/database/repositories/ProviderRepository";
import { FetchPublicProvidersController } from "./presentation/controllers/FetchPublicProvidersController";
import { GetProviderDashboardController } from "./presentation/controllers/GetProviderDashboardController";
import { GetPublicProviderProfileController } from "./presentation/controllers/GetPublicProviderProfileController";
import { createProviderRoutes } from "./presentation/routes/provider.routes";

const providerRepository = new ProviderRepository();
const providerServiceRepository = new ProviderServiceRepository();

const fetchPublicProvidersUsecase = new FetchPublicProvidersUsecase(providerRepository);
const getPublicProviderProfileUsecase = new GetPublicProviderProfileUsecase(
    providerRepository,
    providerServiceRepository
);
const getProviderDashboardUseCase = new GetProviderDashboardUseCase();

const fetchPublicProvidersController = new FetchPublicProvidersController(fetchPublicProvidersUsecase);
const getPublicProviderProfileController = new GetPublicProviderProfileController(
    getPublicProviderProfileUsecase
);
const getProviderDashboardController = new GetProviderDashboardController(
    getProviderDashboardUseCase
);

const controllers = {
    fetchPublicProvidersController,
    getPublicProviderProfileController,
    getProviderDashboardController,
};

export type ProviderControllerType = typeof controllers;

export { providerRepository };
export const providerRoutes = createProviderRoutes(controllers, authMiddleware);
