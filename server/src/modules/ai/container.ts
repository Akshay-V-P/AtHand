import { authMiddleware } from "../auth/container";
import { categoryRepository } from "../category/container";
import { createServiceRequestUseCase } from "../service-request/container";

import { SendTroubleshootingMessageUsecase } from "./application/usecases/SentTroubleshootingMessageUsecase";
import { GenerateServiceRequestDraftUsecase } from "./application/usecases/GenerateServiceRequestDraftUsecase";
import { ProcessTroubleshootingMessageUsecase } from "./application/usecases/ProcessTroubleshootingMessageUsecase";
import { ListTroubleshootingConversationsUsecase } from "./application/usecases/ListTroubleshootingConversationsUsecase";
import { GetTroubleshootingConversationUsecase } from "./application/usecases/GetTroubleshootingConversationUsecase";
import { UpdateTroubleshootingDraftUsecase } from "./application/usecases/UpdateTroubleshootingDraftUsecase";
import { SubmitTroubleshootingServiceRequestUsecase } from "./application/usecases/SubmitTroubleshootingServiceRequestUsecase";

import { TroubleshootingGraphAdapter } from "./infrastructure/graph/TroubleshootingGraphAdaptor";
import { GeminiServiceRequestDraftGenerator } from "./infrastructure/llm/GeminiServiceRequestDraftGenerator";
import { createExtractorModel } from "./infrastructure/llm/GeminiProvider";
import { TroubleshootingConversationRepository } from "./infrastructure/presistance/repositories/TroubleshootingConversationRepository";

import { AiController } from "./presentation/controllers/AiController";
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

const conversationRepository = new TroubleshootingConversationRepository();

const processTroubleshootingMessageUsecase =
    new ProcessTroubleshootingMessageUsecase(
        sendTroubleshootingMessageUsecase,
        conversationRepository
    );

const listTroubleshootingConversationsUsecase =
    new ListTroubleshootingConversationsUsecase(conversationRepository);

const getTroubleshootingConversationUsecase =
    new GetTroubleshootingConversationUsecase(conversationRepository);

const updateTroubleshootingDraftUsecase = new UpdateTroubleshootingDraftUsecase(
    conversationRepository,
    categoryRepository
);

const submitTroubleshootingServiceRequestUsecase =
    new SubmitTroubleshootingServiceRequestUsecase(
        conversationRepository,
        categoryRepository,
        createServiceRequestUseCase
    );

const aiController = new AiController(
    processTroubleshootingMessageUsecase,
    listTroubleshootingConversationsUsecase,
    getTroubleshootingConversationUsecase,
    updateTroubleshootingDraftUsecase,
    submitTroubleshootingServiceRequestUsecase
);

export const aiRoutes = createTroubleshootingRoutes(
    aiController,
    authMiddleware
);
