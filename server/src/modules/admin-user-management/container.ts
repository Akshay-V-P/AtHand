import { UserRepository } from "../auth/infrastructure/database/repositories/UserRepository";
import { BlockUserUsecase } from "./application/usecases/BlockUserUsecase";
import { GetAllUsersUsecase } from "./application/usecases/GetAllUserUsecase";
import { GetUserUsecase } from "./application/usecases/GetUserUsecase";
import { UnblockUserUsecase } from "./application/usecases/UnblockUserUsecase";
import { UpdateUserUsecase } from "./application/usecases/UpdateUserUsecase";
import { AdminUserManagementController } from "./presentation/controllers/AdminUserManagementController";
import { createAdminUserManagementRoute } from "./presentation/routes/AdminUserMang.route";
import { adminAuthMiddleware } from "../auth/container";

const userRepository = new UserRepository()

const getAllUserUsecase = new GetAllUsersUsecase(userRepository)
const getUserUsecase = new GetUserUsecase(userRepository)
const updateUserUsecase = new UpdateUserUsecase(userRepository)
const blockUserUsecase = new BlockUserUsecase(userRepository)
const unblockUserUsecase = new UnblockUserUsecase(userRepository)

const adminUserManagementController = new AdminUserManagementController(
    getAllUserUsecase,
    getUserUsecase,
    updateUserUsecase,
    blockUserUsecase,
    unblockUserUsecase
)

export const adminUserMangRoutes = createAdminUserManagementRoute(adminUserManagementController, adminAuthMiddleware)
