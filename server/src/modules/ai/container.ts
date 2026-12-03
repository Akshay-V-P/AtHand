import { authMiddleware } from "../auth/container";
import { categoryRepository } from "../category/container";

import { SendTroubleshootingMessageUsecase } from "./application/usecases/SentTroubleshootingMessageUsecase";
import { GenerateServiceRequestDraftUsecase } from "./application/usecases/GenerateServiceRequestDraftUsecase";

import { TroubleshootingGraphAdapter } from "./infrastructure/graph/TroubleshootingGraphAdaptor";
import { GeminiServiceRequestDraftGenerator } from "./infrastructure/llm/GeminiServiceRequestDraftGenerator";
import { createExtractorModel } from "./infrastructure/llm/GeminiProvider";

import { TroubleshootingController } from "./presentation/controllers/TroubleshootingController";
import { createTroubleshootingRoutes } from "./presentation/routes/AiRoutes";

const model = createExtractorModel();

const troubleshootingGraph = new TroubleshootingGraphAdapter(model);

const draftGenerator = new GeminiServiceRequestDraftGenerator(model);

const generateServiceRequestDraftUsecase =
    new GenerateServiceRequestDraftUsecase(
        categoryRepository,
        draftGenerator
    );

const sendTroubleshootingMessageUsecase =
    new SendTroubleshootingMessageUsecase(
        troubleshootingGraph,
        generateServiceRequestDraftUsecase
    );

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