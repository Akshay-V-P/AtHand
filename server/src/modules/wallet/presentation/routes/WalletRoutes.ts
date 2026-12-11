import { Router } from "express";
import { AuthMiddleware } from "../../../auth/presentation/middlewares/AuthMiddleware";
import { WalletController } from "../controllers/WalletController";

export const createWalletRoutes = (controller: WalletController, authMiddleware: AuthMiddleware): Router => {
    const router = Router();

    router.use(authMiddleware.execute);

    // Specific customer & provider wallet routes (defined before :id to prevent route shadowing)
    router.get('/customer/transactions', controller.getCustomerWalletTransactions);
    router.get('/customer', controller.getCustomerWallet);

    router.get('/provider/transactions', controller.getProviderWalletTransactions);
    router.get('/provider', controller.getProviderWallet);

    // Generic transaction routes
    router.post('/transactions', controller.createWalletTransaction);
    router.post('/:id/transactions', controller.createWalletTransaction);
    router.get('/transactions', controller.getWalletTransactions);
    router.get('/transactions/:id', controller.getWalletTransactionById);
    router.get('/:id/transactions', controller.getWalletTransactions);

    // Generic wallet CRUD and status routes
    router.post('/', controller.createWallet);
    router.get('/:id', controller.getWallet);
    router.patch('/:id/balance', controller.updateWalletBalance);
    router.patch('/:id/block', controller.blockWallet);
    router.patch('/:id/unblock', controller.unblockWallet);

    return router;
};

