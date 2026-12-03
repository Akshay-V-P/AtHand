import { Request, Response, NextFunction } from "express";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { ResponseHandler } from "../../../../shared/presentation/ResponseHandler";
import type { ProcessTroubleshootingMessageUsecase } from "../../application/usecases/ProcessTroubleshootingMessageUsecase";

export class TroubleshootingController {
    constructor(
        private readonly processTroubleshootingMessageUsecase: ProcessTroubleshootingMessageUsecase
    ) {}

    async handle(req: Request, res: Response, next: NextFunction) {
        try {
            const userId = req.user?.id;
            if (!userId) {
                ResponseHandler.error(
                    res,
                    HttpStatus.UNAUTHORIZED,
                    "User not authenticated"
                );
                return;
            }

            const { message, sessionId } = req.body;

            const result =
                await this.processTroubleshootingMessageUsecase.execute({
                    userId,
                    message,
                    sessionId,
                });

            res.status(200).json({
                success: true,
                data: result,
            });
        } catch (error) {
            next(error);
        }
    }
}
