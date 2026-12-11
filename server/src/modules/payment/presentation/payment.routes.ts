import { Router } from "express";
import { PaymentController } from "./controllers/PaymentController";
import { AuthMiddleware } from "../../auth/presentation/middlewares/AuthMiddleware";
import { AdminAuthMiddleware } from "../../auth/presentation/middlewares/AdminAuthMiddleware";

export const createPaymentRoutes = (
    controller: PaymentController,
    authMiddleware: AuthMiddleware,
    adminAuthMiddleware: AdminAuthMiddleware
): Router => {
    const router = Router();

    // Webhook endpoint (public with Razorpay HMAC signature verification)
    router.post("/webhook", controller.handleWebhook);

    // Protected routes requiring user authentication
    router.post("/initiate", authMiddleware.execute, controller.initiatePayment);
    router.post("/verify", authMiddleware.execute, controller.verifyPayment);
    router.post("/wallet-pay", authMiddleware.execute, controller.payWithWallet);
    router.post("/failure", authMiddleware.execute, controller.reportFailure);

    // Admin financial visibility routes
    router.get("/admin/finances/summary", adminAuthMiddleware.execute, controller.getFinancialSummary);
    router.get("/admin/finances/ledger", adminAuthMiddleware.execute, controller.getCommissionLedger);
    router.get("/admin/finances/top-providers", adminAuthMiddleware.execute, controller.getTopProviders);
    router.get("/admin/finances/report", adminAuthMiddleware.execute, controller.getFinanceReport);

    // Order and payment query routes
    router.get("/order/:orderId", authMiddleware.execute, controller.getPaymentsByOrder);
    router.get("/:id", authMiddleware.execute, controller.getPaymentById);
    router.post("/:id/refund", authMiddleware.execute, controller.refundPayment);

    return router;
};
