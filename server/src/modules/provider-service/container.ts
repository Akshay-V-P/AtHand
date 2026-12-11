import { authMiddleware, activeProviderMiddleware } from "../auth/container";
import { ProviderRepository } from "../provider/infrastructure/database/repositories/ProviderRepository";
import { ProviderServiceRepository } from "./infrastructure/database/repositories/ProviderServiceRepository";
import { CreateProviderServiceUsecase } from "./application/usecases/CreateProviderServiceUsecase";
import { GetProviderCatalogAnalyticsUsecase } from "./application/usecases/GetProviderCatalogAnalyticsUsecase";
import { GetProviderServiceUsecase } from "./application/usecases/GetProviderServiceUsecase";
import { GetProviderServicesUsecase } from "./application/usecases/GetProviderServicesUsecase";
import { UpdateProviderServiceUsecase } from "./application/usecases/UpdateProviderServiceUsecase";
import { ProviderServiceController } from "./presentation/controllers/ProviderServiceController";
import { createProviderServiceRoutes } from "./presentation/routes/provider-service.routes";
import { S3ProviderServiceUrlService } from "./infrastructure/services/S3ProviderServiceUrlService";
import { GetUploadUrlUsecase } from "./application/usecases/GetUploadUrlUsecase";
import { GetNearbyServicesUsecase } from "./application/usecases/GetNearbyServicesUsecase";
import { GetPopularServicesUsecase } from "./application/usecases/GetPopularServicesUsecase";
import { s3client } from "../../config/s3";

const providerServiceRepository = new ProviderServiceRepository();
const providerRepository = new ProviderRepository();
const s3ProviderServiceUrlService = new S3ProviderServiceUrlService(s3client);

const createProviderServiceUsecase = new CreateProviderServiceUsecase(providerServiceRepository, providerRepository);
const getProviderServiceUsecase = new GetProviderServiceUsecase(providerServiceRepository);
const getProviderServicesUsecase = new GetProviderServicesUsecase(providerServiceRepository);
const getProviderCatalogAnalyticsUsecase = new GetProviderCatalogAnalyticsUsecase(
    providerServiceRepository,
    providerRepository
);
const updateProviderServiceUsecase = new UpdateProviderServiceUsecase(providerServiceRepository, providerRepository);
const getUploadUrlUsecase = new GetUploadUrlUsecase(s3ProviderServiceUrlService);
const getNearbyServicesUsecase = new GetNearbyServicesUsecase(providerServiceRepository);
const getPopularServicesUsecase = new GetPopularServicesUsecase(providerServiceRepository);

const providerServiceController = new ProviderServiceController(
    createProviderServiceUsecase,
    getProviderServiceUsecase,
    getProviderServicesUsecase,
    getProviderCatalogAnalyticsUsecase,
    updateProviderServiceUsecase,
    getUploadUrlUsecase,
    getNearbyServicesUsecase,
    getPopularServicesUsecase
);

export const providerServiceRoutes = createProviderServiceRoutes(
    providerServiceController,
    authMiddleware,
    activeProviderMiddleware
);
