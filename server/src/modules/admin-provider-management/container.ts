import { CategoryRepository } from "../category/infrastructure/database/repositories/CategroryRepository";
import { ProviderServiceRepository } from "../provider-service/infrastructure/database/repositories/ProviderServiceRepository";
import { GetDocumentsUsecase } from "../provider/application/usecases/GetDocumentsUsecase";
import { GetProviderUsecase } from "../provider/application/usecases/GetProviderUsecase";
import { UpdateDocumentUsecase } from "../provider/application/usecases/UpdateDocumentUsecase";
import { UpdateProviderUsecase } from "../provider/application/usecases/UpdateProviderUsecase";
import { ProviderDocumentRepository } from "../provider/infrastructure/database/repositories/ProviderDocumentRepository";
import { ProviderDraftRepository } from "../provider/infrastructure/database/repositories/ProviderDraftRepository";
import { ProviderRepository } from "../provider/infrastructure/database/repositories/ProviderRepository";
import { AdminUpdateProviderServiceUsecase } from "./application/usecases/AdminUpdateProviderServiceUsecase";
import { BlockProviderServiceUsecase } from "./application/usecases/BlockProviderServiceUsecase";
import { FetchProvidersUsecase } from "./application/usecases/FetchProvidersUsecase";
import { GetAdminProviderServicesUsecase } from "./application/usecases/GetAdminProviderServicesUsecase";
import { GetProviderPerformanceMetricsUsecase } from "./application/usecases/GetProviderPerformanceMetricsUsecase";
import { UnblockProviderServiceUsecase } from "./application/usecases/UnblockProviderServiceUsecase";
import { UpdateProviderStatusUsecase } from "./application/usecases/UpdateProviderStatusUsecase";
import { WalletRepositoryImpl } from "../wallet/infrastructure/database/repositories/WalletRepositoryImpl";
import { AdminProviderManagementController } from "./presentation/controllers/AdminProviderManagementController";
import { createAdminProviderManageRoutes } from "./presentation/routes/adminProvManage.routes";
import { adminAuthMiddleware } from "../auth/container";
import { eventBus } from "../../shared/events";

const providerRepository = new ProviderRepository();
const documentRepository = new ProviderDocumentRepository();
const providerDraftRepository = new ProviderDraftRepository();
const providerServiceRepository = new ProviderServiceRepository();
const categoryRepository = new CategoryRepository();
const walletRepository = new WalletRepositoryImpl();

const fetchProvidersUsecase = new FetchProvidersUsecase(providerRepository);
const getProviderUsecase = new GetProviderUsecase(providerRepository);
const getDocumentsUsecase = new GetDocumentsUsecase(documentRepository);
const updateDocumentUsecase = new UpdateDocumentUsecase(documentRepository, providerRepository, providerDraftRepository);
const updateProviderStatusUsecase = new UpdateProviderStatusUsecase(providerRepository, documentRepository, walletRepository, eventBus);

const updateProviderUsecase = new UpdateProviderUsecase(providerRepository, categoryRepository);

const getAdminProviderServicesUsecase = new GetAdminProviderServicesUsecase(
    providerRepository,
    providerServiceRepository
);
const getProviderPerformanceMetricsUsecase = new GetProviderPerformanceMetricsUsecase(
    providerRepository
);
const adminUpdateProviderServiceUsecase = new AdminUpdateProviderServiceUsecase(
    providerServiceRepository,
    categoryRepository
);
const blockProviderServiceUsecase = new BlockProviderServiceUsecase(providerServiceRepository);
const unblockProviderServiceUsecase = new UnblockProviderServiceUsecase(providerServiceRepository);

const adminProviderManagementController = new AdminProviderManagementController(
    fetchProvidersUsecase,
    getProviderUsecase,
    updateProviderUsecase,
    getDocumentsUsecase,
    updateDocumentUsecase,
    updateProviderStatusUsecase,
    getAdminProviderServicesUsecase,
    getProviderPerformanceMetricsUsecase,
    adminUpdateProviderServiceUsecase,
    blockProviderServiceUsecase,
    unblockProviderServiceUsecase
);

export const adminProvManageRoutes = createAdminProviderManageRoutes(
    adminProviderManagementController,
    adminAuthMiddleware
);
