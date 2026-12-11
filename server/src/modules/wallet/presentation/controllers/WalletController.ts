import { NextFunction, Request, Response } from "express";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { ResponseHandler } from "../../../../shared/presentation/ResponseHandler";
import { BlockWalletUsecase } from "../../application/usecases/BlockWalletUsecase";
import { CreateWalletTransactionUseCase } from "../../application/usecases/CreateWalletTransactionUseCase";
import { CreateWalletUseCase } from "../../application/usecases/CreateWalletUseCase";
import { GetCustomerWalletUseCase } from "../../application/usecases/GetCustomerWalletUseCase";
import { GetProviderWalletUseCase } from "../../application/usecases/GetProviderWalletUseCase";
import { GetWalletTransactionByIdUseCase } from "../../application/usecases/GetWalletTransactionByIdUseCase";
import { GetWalletTransactionsUseCase } from "../../application/usecases/GetWalletTransactionsUseCase";
import { GetWalletUseCase } from "../../application/usecases/GetWalletUseCase";
import { UnblockWalletUsecase } from "../../application/usecases/UnblockWalletUsecase";
import { UpdateWalletBalanceUseCase } from "../../application/usecases/UpdateWalletBalanceUseCase";
import { WalletType } from "../../domain/entities/Wallet";
import {
    WalletTransactionCategory,
    WalletTransactionStatus,
    WalletTransactionType,
} from "../../domain/entities/WalletTransaction";

export class WalletController {
    constructor(
        private readonly createWalletUsecase: CreateWalletUseCase,
        private readonly getWalletUsecase: GetWalletUseCase,
        private readonly updateWalletBalanceUseCase: UpdateWalletBalanceUseCase,
        private readonly blockWalletUsecase: BlockWalletUsecase,
        private readonly unblockWalletUsecase: UnblockWalletUsecase,
        private readonly getCustomerWalletUseCase: GetCustomerWalletUseCase,
        private readonly getProviderWalletUseCase: GetProviderWalletUseCase,
        private readonly createWalletTransactionUseCase: CreateWalletTransactionUseCase,
        private readonly getWalletTransactionByIdUseCase: GetWalletTransactionByIdUseCase,
        private readonly getWalletTransactionsUseCase: GetWalletTransactionsUseCase
    ) {}

    private parseTransactionQuery(query: Request["query"]) {
        return {
            page: query.page ? parseInt(query.page as string, 10) : undefined,
            limit: query.limit ? parseInt(query.limit as string, 10) : undefined,
            type: query.type as WalletTransactionType | undefined,
            category: query.category as WalletTransactionCategory | undefined,
            status: query.status as WalletTransactionStatus | undefined,
            startDate: query.startDate as string | undefined,
            endDate: query.endDate as string | undefined,
        };
    }

    createWallet = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { userId } = req.body;
            if (!userId) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, "Provide a valid userId");
                return;
            }

            const result = await this.createWalletUsecase.execute({ userId });
            ResponseHandler.success(res, HttpStatus.OK, "Wallet created", result);
        } catch (error) {
            next(error);
        }
    };

    getWallet = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = req.params as { id: string };
            if (!id) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, "Wallet id required");
                return;
            }

            const wallet = await this.getWalletUsecase.execute(id);
            ResponseHandler.success(res, HttpStatus.OK, "Wallet fetched", wallet);
        } catch (error) {
            next(error);
        }
    };

    updateWalletBalance = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const { id } = req.params as { id: string };
            if (!id) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, "Wallet id is required");
                return;
            }

            const { balance } = req.body;
            if (balance === undefined || typeof balance !== "number" || balance < 0 || isNaN(balance)) {
                ResponseHandler.error(
                    res,
                    HttpStatus.BAD_REQUEST,
                    "Valid balance is required and must be non-negative"
                );
                return;
            }

            const updatedWallet = await this.updateWalletBalanceUseCase.execute(id, { balance });
            ResponseHandler.success(res, HttpStatus.OK, "Wallet balance updated", updatedWallet);
        } catch (error) {
            next(error);
        }
    };

    blockWallet = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = req.params as { id: string };
            if (!id) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, "Id is not provided");
                return;
            }
            const wallet = await this.blockWalletUsecase.execute(id);
            ResponseHandler.success(res, HttpStatus.OK, "Wallet blocked", wallet);
        } catch (error) {
            next(error);
        }
    };

    unblockWallet = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { id } = req.params as { id: string };
            if (!id) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, "Id is not prvided");
                return;
            }

            await this.unblockWalletUsecase.execute(id);
            ResponseHandler.success(res, HttpStatus.OK, "Wallet unblocked");
        } catch (error) {
            next(error);
        }
    };

    getCustomerWallet = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) {
                ResponseHandler.error(res, HttpStatus.UNAUTHORIZED, "Unauthorized");
                return;
            }

            const wallet = await this.getCustomerWalletUseCase.execute(userId);
            ResponseHandler.success(res, HttpStatus.OK, "Customer wallet fetched", wallet);
        } catch (error) {
            next(error);
        }
    };

    getProviderWallet = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) {
                ResponseHandler.error(res, HttpStatus.UNAUTHORIZED, "Unauthorized");
                return;
            }

            const wallet = await this.getProviderWalletUseCase.execute({
                userId,
                roles: req.user?.role,
            });

            ResponseHandler.success(res, HttpStatus.OK, "Provider wallet fetched", wallet);
        } catch (error) {
            next(error);
        }
    };

    getCustomerWalletTransactions = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) {
                ResponseHandler.error(res, HttpStatus.UNAUTHORIZED, "Unauthorized");
                return;
            }

            const result = await this.getWalletTransactionsUseCase.execute({
                userId,
                walletType: WalletType.CUSTOMER,
                roles: req.user?.role,
                ...this.parseTransactionQuery(req.query),
            });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Customer wallet transactions fetched",
                result
            );
        } catch (error) {
            next(error);
        }
    };

    getProviderWalletTransactions = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) {
                ResponseHandler.error(res, HttpStatus.UNAUTHORIZED, "Unauthorized");
                return;
            }

            await this.getProviderWalletUseCase.execute({
                userId,
                roles: req.user?.role,
            });

            const result = await this.getWalletTransactionsUseCase.execute({
                userId,
                walletType: WalletType.PROVIDER,
                roles: req.user?.role,
                ...this.parseTransactionQuery(req.query),
            });

            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "Provider wallet transactions fetched",
                result
            );
        } catch (error) {
            next(error);
        }
    };

    createWalletTransaction = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) {
                ResponseHandler.error(res, HttpStatus.UNAUTHORIZED, "Unauthorized");
                return;
            }

            const params = req.params as Record<string, string | undefined>;
            const walletId = params.id || params.walletId || req.body.walletId;
            const {
                type,
                category,
                amount,
                referenceType,
                referenceId,
                description,
                status,
            } = req.body;

            if (!walletId) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, "Wallet ID is required");
                return;
            }

            if (amount === undefined || typeof amount !== "number" || amount <= 0) {
                ResponseHandler.error(
                    res,
                    HttpStatus.BAD_REQUEST,
                    "Valid positive amount is required"
                );
                return;
            }

            const result = await this.createWalletTransactionUseCase.execute({
                walletId,
                userId,
                roles: req.user?.role,
                type,
                category,
                amount,
                referenceType,
                referenceId,
                description,
                status,
            });

            ResponseHandler.success(res, HttpStatus.CREATED, "Transaction created", result);
        } catch (error) {
            next(error);
        }
    };

    getWalletTransactionById = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) {
                ResponseHandler.error(res, HttpStatus.UNAUTHORIZED, "Unauthorized");
                return;
            }

            const { id } = req.params as { id: string };
            if (!id) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, "Transaction ID is required");
                return;
            }

            const result = await this.getWalletTransactionByIdUseCase.execute({
                id,
                userId,
                roles: req.user?.role,
            });

            ResponseHandler.success(res, HttpStatus.OK, "Transaction fetched", result);
        } catch (error) {
            next(error);
        }
    };

    getWalletTransactions = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) {
                ResponseHandler.error(res, HttpStatus.UNAUTHORIZED, "Unauthorized");
                return;
            }

            const params = req.params as Record<string, string | undefined>;
            const walletId =
                params.id ||
                params.walletId ||
                (typeof req.query.walletId === "string" ? req.query.walletId : undefined);

            const result = await this.getWalletTransactionsUseCase.execute({
                walletId,
                userId,
                roles: req.user?.role,
                ...this.parseTransactionQuery(req.query),
            });

            ResponseHandler.success(res, HttpStatus.OK, "Transactions fetched", result);
        } catch (error) {
            next(error);
        }
    };
}
