import { NextFunction, Request, Response } from "express";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { ResponseHandler } from "../../../../shared/presentation/ResponseHandler";
import { ProviderStatus } from "../../../provider/domain/enums/ProviderStatus";
import { IProviderRepository } from "../../../provider/domain/repositories/IProviderRepository";

/**
 * Ensures the authenticated user owns an ACTIVE provider account before
 * accessing provider-only endpoints.
 */
export class ActiveProviderMiddleware {
    constructor(private readonly providerRepository: IProviderRepository) {}

    execute = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const userId = req.user?.id;
            if (!userId) {
                ResponseHandler.error(res, HttpStatus.UNAUTHORIZED, "Unauthorized");
                return;
            }

            const provider = await this.providerRepository.findByUserId(userId);
            if (!provider || !provider.id) {
                ResponseHandler.error(res, HttpStatus.FORBIDDEN, "Provider account required");
                return;
            }

            const isApproved =
                provider.status === ProviderStatus.ACTIVE ||
                (provider.status as string) === "APPROVED";

            if (!isApproved) {
                ResponseHandler.error(res, HttpStatus.FORBIDDEN, "Provider account is not active");
                return;
            }

            req.provider = {
                id: provider.id,
                userId: provider.userId,
                status: provider.status,
            };

            next();
        } catch (error) {
            next(error);
        }
    };
}
