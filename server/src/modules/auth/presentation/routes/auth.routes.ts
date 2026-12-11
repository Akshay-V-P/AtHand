import { Router } from "express";
import { AuthMiddleware } from "../middlewares/AuthMiddleware";
import { RegistrationMiddleware } from "../middlewares/RegistrationMiddleware";
import { AUTH_ROUTE } from "../constants/routeConstants";
import { AuthController } from "../controllers/AuthController";

export function createAuthRoutes(authController: AuthController, authMiddleware: AuthMiddleware, registrationMiddleware: RegistrationMiddleware): Router {
    const router = Router()

    router.post(AUTH_ROUTE.SIGNUP, authController.signup)
    router.post(AUTH_ROUTE.VERIFY, registrationMiddleware.execute, authController.verifyOtp)
    router.get(AUTH_ROUTE.OTPSTATUS, registrationMiddleware.execute, authController.otpStatus)
    router.post(AUTH_ROUTE.RESEND, registrationMiddleware.execute, authController.resendOtp)
    router.post(AUTH_ROUTE.LOGIN, authController.login)
    router.post(AUTH_ROUTE.LOGOUT, authMiddleware.execute, authController.logout)
    router.get(AUTH_ROUTE.REFRESH, authController.refresh)
    router.post(AUTH_ROUTE.ME, authMiddleware.execute, authController.me)
    router.post(AUTH_ROUTE.FORGOT_PASSWORD, authController.forgotPassword)
    router.post(AUTH_ROUTE.UPDATE_PASSWORD, authController.updatePassword)
    router.post(AUTH_ROUTE.VERIFY_RESET_TOKEN, authController.verifyResetToken)
    router.post(AUTH_ROUTE.GOOGLE, authController.google)
    router.post(AUTH_ROUTE.VERIFY_PASSWORD, authMiddleware.execute, authController.verifyPassword)
    router.post(AUTH_ROUTE.ADMIN_REFRESH, authController.adminRefresh)
    router.post(AUTH_ROUTE.PROFILE_UPLOAD_URL, authMiddleware.execute, authController.createProfileUploadUrl)
    router.patch(AUTH_ROUTE.UPDATE_PROFILE, authMiddleware.execute, authController.updateProfile)

    return router
}