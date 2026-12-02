import { authMiddleware } from "../auth/container";
import { SendTroubleshootingMessageUsecase } from "./application/usecases/SentTroubleshootingMessageUsecase";
import { TroubleshootingGraphAdapter } from "./infrastructure/graph/TroubleshootingGraphAdaptor";
import { createExtractorModel } from "./infrastructure/llm/GeminiProvider";
import { TroubleshootingController } from "./presentation/controllers/TroubleshootingController";
import { createTroubleshootingRoutes } from "./presentation/routes/AiRoutes";

// Infrastructure
const model = createExtractorModel();

const troubleshootingGraph = new TroubleshootingGraphAdapter(model);

// Application
const sendTroubleshootingMessageUsecase =
    new SendTroubleshootingMessageUsecase(troubleshootingGraph);

const troubleshootingController = new TroubleshootingController(
    sendTroubleshootingMessageUsecase
);

const controllers = {
    troubleshootingController,
};

export type AiControllerType = typeof controllers;

export const aiRoutes = createTroubleshootingRoutes(
    controllers,
    authMiddleware
);