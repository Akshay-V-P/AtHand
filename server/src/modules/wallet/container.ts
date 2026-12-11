import { authMiddleware } from "../auth/container";
import { UserRepository } from "../auth/infrastructure/database/repositories/UserRepository";
import { providerRepository } from "../provider/container";
import { BlockWalletUsecase } from "./application/usecases/BlockWalletUsecase";
import { CreateWalletUseCase } from "./application/usecases/CreateWalletUseCase";
import { GetCustomerWalletUseCase } from "./application/usecases/GetCustomerWalletUseCase";
import { GetProviderWalletUseCase } from "./application/usecases/GetProviderWalletUseCase";
import { GetWalletUseCase } from "./application/usecases/GetWalletUseCase";
import { UnblockWalletUsecase } from "./application/usecases/UnblockWalletUsecase";
import { UpdateWalletBalanceUseCase } from "./application/usecases/UpdateWalletBalanceUseCase";
import { CreateWalletTransactionUseCase } from "./application/usecases/CreateWalletTransactionUseCase";
import { GetWalletTransactionByIdUseCase } from "./application/usecases/GetWalletTransactionByIdUseCase";
import { GetWalletTransactionsUseCase } from "./application/usecases/GetWalletTransactionsUseCase";
import { WalletRepositoryImpl } from "./infrastructure/database/repositories/WalletRepositoryImpl";
import { WalletTransactionRepositoryImpl } from "./infrastructure/database/repositories/WalletTransactionRepositoryImpl";
import { WalletController } from "./presentation/controllers/WalletController";
import { createWalletRoutes } from "./presentation/routes/WalletRoutes";
import { eventBus } from "../../shared/events";

const walletRepository = new WalletRepositoryImpl();
const walletTransactionRepository = new WalletTransactionRepositoryImpl();
const userRepository = new UserRepository();

const createWalletUsecase = new CreateWalletUseCase(walletRepository, userRepository);
const updateWalletUsecase = new UpdateWalletBalanceUseCase(walletRepository);
const getWalletUsecase = new GetWalletUseCase(walletRepository);
const blockWalletUsecase = new BlockWalletUsecase(walletRepository);
const unblockWalletUsecase = new UnblockWalletUsecase(walletRepository);

const getCustomerWalletUseCase = new GetCustomerWalletUseCase(walletRepository);
const getProviderWalletUseCase = new GetProviderWalletUseCase(walletRepository, providerRepository);

const createWalletTransactionUseCase = new CreateWalletTransactionUseCase(
  walletRepository,
  walletTransactionRepository,
  eventBus
);
const getWalletTransactionByIdUseCase = new GetWalletTransactionByIdUseCase(
  walletRepository,
  walletTransactionRepository
);
const getWalletTransactionsUseCase = new GetWalletTransactionsUseCase(
  walletRepository,
  walletTransactionRepository
);

const walletController = new WalletController(
  createWalletUsecase,
  getWalletUsecase,
  updateWalletUsecase,
  blockWalletUsecase,
  unblockWalletUsecase,
  getCustomerWalletUseCase,
  getProviderWalletUseCase,
  createWalletTransactionUseCase,
  getWalletTransactionByIdUseCase,
  getWalletTransactionsUseCase
);

export { walletRepository, walletTransactionRepository, createWalletTransactionUseCase };
export const walletRoutes = createWalletRoutes(walletController, authMiddleware);

