import { NextFunction, Request, Response } from "express";
import { PaginatedResult } from "../../../../shared/application/dtos/PaginatedResultDTO";
import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { ResponseHandler } from "../../../../shared/presentation/ResponseHandler";
import { UserUpdateDto } from "../../../auth/application/dto/UserUpdateDto";
import { User } from "../../../auth/domain/entities/User";
import { GetUsersDTO } from "../../application/dtos/GetUserDTO";
import { USER_MANG_MSG } from "../constants/USER_MANG_MSG";

interface UpdateUserInput {
    id: string;
    data: UserUpdateDto;
}

export class AdminUserManagementController {
    constructor(
        private readonly fetchUsersUsecase: IUsecase<GetUsersDTO, PaginatedResult<User>>,
        private readonly getUserUsecase: IUsecase<string, User>,
        private readonly updateUserUsecase: IUsecase<UpdateUserInput, void>,
        private readonly blockUserUsecase: IUsecase<string, void>,
        private readonly unblockUserUsecase: IUsecase<string, void>
    ) {}

    fetchUsers = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const query = req.query;
            const page = Number(query.page) || 1;
            const limit = Number(query.limit) <= 10 ? Number(query.limit) : 10;

            const search = typeof query.search === "string" ? query.search : undefined;
            const status = typeof query.status === "string" ? query.status : undefined;
            const isVerified = typeof query.isVerified === "string" ? query.isVerified : undefined;
            const sort = typeof query.sort === "string" ? query.sort : undefined;
            const sortOrder =
                typeof query.sortOrder === "string" &&
                (query.sortOrder === "asc" || query.sortOrder === "desc")
                    ? query.sortOrder
                    : undefined;

            const users = await this.fetchUsersUsecase.execute({
                page,
                limit,
                search,
                status,
                isVerified,
                sort,
                sortOrder,
            });

            ResponseHandler.success(res, HttpStatus.OK, USER_MANG_MSG.FETCHED_USERS, users);
        } catch (error) {
            next(error);
        }
    };

    getUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = req.params as { id: string };
            const user = await this.getUserUsecase.execute(id);
            ResponseHandler.success(res, HttpStatus.OK, USER_MANG_MSG.FETCHED_USER, user);
        } catch (error) {
            next(error);
        }
    };

    updateUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = req.params as { id: string };
            const data: UserUpdateDto = req.body;

            await this.updateUserUsecase.execute({ id, data });
            ResponseHandler.success(res, HttpStatus.OK, USER_MANG_MSG.USER_UPDATED);
        } catch (error) {
            next(error);
        }
    };

    blockUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = req.params as { id: string };
            await this.blockUserUsecase.execute(id);
            ResponseHandler.success(res, HttpStatus.OK, USER_MANG_MSG.USER_BLOCKED);
        } catch (error) {
            next(error);
        }
    };

    unblockUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = req.params as { id: string };
            await this.unblockUserUsecase.execute(id);
            ResponseHandler.success(res, HttpStatus.OK, USER_MANG_MSG.USER_UNBLOCKED);
        } catch (error) {
            next(error);
        }
    };
}
