import { s3client } from "../../config/s3"
import { validate } from "../../shared/middleware/ValidationMiddleware"
import { CreateFileUploadUrlUsecase } from "./application/usecases/CreateFileUploadUrlUsecase"
import { CreateProviderUsecase } from "./application/usecases/CreateProviderUsercase"
import { GetImageDisplayUrlUsecase } from "../provider/application/usecases/GetImageDisplayUrlUsecase"
import { GetProvierDraftDetailsUsecase } from "./application/usecases/GetProviderDraftDetailsUsecase"
import { GetProviderUsecase } from "../provider/application/usecases/GetProviderUsecase"
import { UpdateProviderUsecase } from "../provider/application/usecases/UpdateProviderUsecase"
import { GetAllCategoriesUsecase } from "../category/application/usecases/GetAllCategoriesUsecase"
import { UploadBusinessDetailsDraftUsecase } from "./application/usecases/UploadBusinessDetailsUsecase"
import { UploadDocumentUsecase } from "./application/usecases/UploadDocumentUsecase"
import { ProviderDocumentRepository } from "../provider/infrastructure/database/repositories/ProviderDocumentRepository"
import { ProviderDraftRepository } from "../provider/infrastructure/database/repositories/ProviderDraftRepository"
import { ProviderRepository } from "../provider/infrastructure/database/repositories/ProviderRepository"
import { CategoryRepository } from "../category/infrastructure/database/repositories/CategroryRepository"
import { S3UploadUrlService } from "../provider/infrastructure/services/S3UrlService"
import { ProviderApplicationController } from "./presentation/controllers/ProviderApplicationController"
import { createProviderApplicationRoute } from "./presentation/routes/providerApplication.routes"
import { createProviderSchema } from "./presentation/validators/createProvider.schema"
import { uploadDocumentSchema } from "./presentation/validators/uploadDocument.schema"
import { updateProviderDraftSchema } from "./presentation/validators/uploadProviderDraft.schema"
import { UserRepository } from "../auth/infrastructure/database/repositories/UserRepository"
import { authMiddleware } from "../auth/container"
import { eventBus } from "../../shared/events"

const providerRepository = new ProviderRepository()
const documentRepository = new ProviderDocumentRepository()
const providerDraftRepository = new ProviderDraftRepository()
const categoryRepository = new CategoryRepository()
const userRepository = new UserRepository()

const s3UploadUrlService = new S3UploadUrlService(s3client)


const createProviderUsecase = new CreateProviderUsecase(providerRepository, providerDraftRepository, userRepository, eventBus)
const uploadDocumentUsecase = new UploadDocumentUsecase(documentRepository, providerRepository)
const uploadBusinessDetailsUsecase = new UploadBusinessDetailsDraftUsecase(providerDraftRepository, providerRepository, documentRepository)
const createUploadUrlUsecase = new CreateFileUploadUrlUsecase(s3UploadUrlService)
const getProviderDraftUsecase = new GetProvierDraftDetailsUsecase(providerDraftRepository)
const getProviderUsecase = new GetProviderUsecase(providerRepository)
const getDisplayImageUrlUsecase = new GetImageDisplayUrlUsecase(s3UploadUrlService)
const updateProviderUsecase = new UpdateProviderUsecase(providerRepository, categoryRepository)
const getAllCategoriesUsecase = new GetAllCategoriesUsecase(categoryRepository)


const providerApplicationController = new ProviderApplicationController(
    createProviderUsecase,
    uploadDocumentUsecase,
    uploadBusinessDetailsUsecase,
    createUploadUrlUsecase,
    getProviderDraftUsecase,
    getProviderUsecase,
    getAllCategoriesUsecase,
    getDisplayImageUrlUsecase,
    updateProviderUsecase
)

const providerMiddlewares = {
    validateuploadDocument: validate(uploadDocumentSchema),
    validateCreateProvider: validate(createProviderSchema),
    validateUploadProviderDraft: validate(updateProviderDraftSchema)
}

export type ProvAppMiddlewares = typeof providerMiddlewares

export const provAppRoutes = createProviderApplicationRoute(
    providerApplicationController,
    providerMiddlewares,
    authMiddleware
)
