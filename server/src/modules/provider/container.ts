import { authMiddleware, activeProviderMiddleware } from "../auth/container";
import { ProviderServiceRepository } from "../provider-service/infrastructure/database/repositories/ProviderServiceRepository";
import { FetchPublicProvidersUsecase } from "./application/usecases/FetchPublicProvidersUsecase";
import { GetProviderDashboardUseCase } from "./application/usecases/GetProviderDashboardUseCase";
import { GetPublicProviderProfileUsecase } from "./application/usecases/GetPublicProviderProfileUsecase";
import { ProviderRepository } from "./infrastructure/database/repositories/ProviderRepository";
import { ProviderController } from "./presentation/controllers/ProviderController";
import { createProviderRoutes } from "./presentation/routes/provider.routes";

const providerRepository = new ProviderRepository();
const providerServiceRepository = new ProviderServiceRepository();

const fetchPublicProvidersUsecase = new FetchPublicProvidersUsecase(providerRepository);
const getPublicProviderProfileUsecase = new GetPublicProviderProfileUsecase(
    providerRepository,
    providerServiceRepository
);
const getProviderDashboardUseCase = new GetProviderDashboardUseCase();

const providerController = new ProviderController(
    fetchPublicProvidersUsecase,
    getPublicProviderProfileUsecase,
    getProviderDashboardUseCase
);

export { providerRepository };
export const providerRoutes = createProviderRoutes(providerController, authMiddleware, activeProviderMiddleware);
