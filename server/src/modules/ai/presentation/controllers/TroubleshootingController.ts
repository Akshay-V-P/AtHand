import { Request, Response, NextFunction } from "express";
import { SendTroubleshootingMessageUsecase } from "../../application/usecases/SentTroubleshootingMessageUsecase";

export class TroubleshootingController {
    constructor(
        private readonly sendTroubleshootingMessageUsecase: SendTroubleshootingMessageUsecase
    ) {}

    async handle(req: Request, res: Response, next: NextFunction) {
        try {
            const { message, sessionId } = req.body;

            const result = await this.sendTroubleshootingMessageUsecase.execute({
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