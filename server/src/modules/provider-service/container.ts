import { authMiddleware } from "../auth/container";
import { ProviderRepository } from "../provider/infrastructure/database/repositories/ProviderRepository";
import { ProviderServiceRepository } from "./infrastructure/database/repositories/ProviderServiceRepository";
import { CreateProviderServiceUsecase } from "./application/usecases/CreateProviderServiceUsecase";
import { GetProviderCatalogAnalyticsUsecase } from "./application/usecases/GetProviderCatalogAnalyticsUsecase";
import { GetProviderServiceUsecase } from "./application/usecases/GetProviderServiceUsecase";
import { GetProviderServicesUsecase } from "./application/usecases/GetProviderServicesUsecase";
import { UpdateProviderServiceUsecase } from "./application/usecases/UpdateProviderServiceUsecase";
import { CreateProviderServiceController } from "./presentation/controllers/CreateProviderServiceController";
import { GetProviderCatalogAnalyticsController } from "./presentation/controllers/GetProviderCatalogAnalyticsController";
import { GetProviderServiceController } from "./presentation/controllers/GetProviderServiceController";
import { GetProviderServicesController } from "./presentation/controllers/GetProviderServicesController";
import { UpdateProviderServiceController } from "./presentation/controllers/UpdateProviderServiceController";
import { GetUploadUrlController } from "./presentation/controllers/GetUploadUrlController";
import { GetNearbyServicesController } from "./presentation/controllers/GetNearbyServicesController";
import { GetPopularServicesController } from "./presentation/controllers/GetPopularServicesController";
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

const createController = new CreateProviderServiceController(createProviderServiceUsecase);
const getByIdController = new GetProviderServiceController(getProviderServiceUsecase);
const getAllController = new GetProviderServicesController(getProviderServicesUsecase);
const getCatalogAnalyticsController = new GetProviderCatalogAnalyticsController(
    getProviderCatalogAnalyticsUsecase
);
const updateController = new UpdateProviderServiceController(updateProviderServiceUsecase);
const getUploadUrlController = new GetUploadUrlController(getUploadUrlUsecase);
const getNearbyServicesController = new GetNearbyServicesController(getNearbyServicesUsecase);
const getPopularServicesController = new GetPopularServicesController(getPopularServicesUsecase);

const providerServiceControllers = {
    createController,
    getByIdController,
    getAllController,
    getCatalogAnalyticsController,
    updateController,
    getUploadUrlController,
    getNearbyServicesController,
    getPopularServicesController,
};

export type ProviderServiceControllerType = typeof providerServiceControllers;
export const providerServiceRoutes = createProviderServiceRoutes(
    providerServiceControllers,
    authMiddleware
);
