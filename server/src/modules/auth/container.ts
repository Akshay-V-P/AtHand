import { ForgotPasswordUsecase } from "./application/usecases/ForgotPasswordUsecase";
import { GetProfileUsecase } from "./application/usecases/GetProfileUsecase";
import { LoginUserUsecase } from "./application/usecases/LoginUserUsecase";
import { LogoutUserUseCase } from "./application/usecases/LogoutUserUseCase";
import { OtpStatusUsecase } from "./application/usecases/OtpStatusUsecase";
import { RefreshTokenUsecase } from "./application/usecases/RefreshTokenUsecase";
import { RegisterUserUsecase } from "./application/usecases/RegisterUserUsecase";
import { ResendOtpUsecase } from "./application/usecases/ResendOtpUsecase";
import { SignInWithGoogleUsecase } from "./application/usecases/SignInWithGoogleUsecase";
import { UpdatePasswordUsecase } from "./application/usecases/UpdatePasswordUsecase";
import { VerifyOtpUsecase } from "./application/usecases/VerifyOtpUsecase";
import { VerifyPasswordUsecase } from "./application/usecases/VerifyPasswordUsecase";
import { VerifyResetTokenUsecase } from "./application/usecases/VerifyResetTokenUsecase";
import { PasswordResetTokenRepository } from "./infrastructure/database/repositories/PasswordResetTokenRepository";
import { RedisRefreshTokenRepository } from "./infrastructure/database/repositories/RedisRefreshTokenRepository";
import { UserRepository } from "./infrastructure/database/repositories/UserRepository";
import { CryptoService } from "./infrastructure/services/CryptoService";
import { EmailService } from "./infrastructure/services/EmailService";
import { GoogleAuthService } from "./infrastructure/services/GoogleAuthService";
import { JwtService } from "./infrastructure/services/JwtService";
import { OtpService } from "./infrastructure/services/OtpService";
import { PasswordService } from "./infrastructure/services/PasswordService";
import { AuthController } from "./presentation/controllers/AuthController";
import { AuthMiddleware } from "./presentation/middlewares/AuthMiddleware";
import { AdminAuthMiddleware } from "./presentation/middlewares/AdminAuthMiddleware";
import { ActiveProviderMiddleware } from "./presentation/middlewares/ActiveProviderMiddleware";
import { RegistrationMiddleware } from "./presentation/middlewares/RegistrationMiddleware";
import { ProviderRepository } from "../provider/infrastructure/database/repositories/ProviderRepository";
import { createAuthRoutes } from "./presentation/routes/auth.routes";
import { CreateProfileUploadUrlUsecase } from "./application/usecases/CreateProfileUploadUrlUsecase";
import { UpdateUserProfileUsecase } from "./application/usecases/UpdateUserProfileUsecase";
import { S3UserProfileUrlService } from "./infrastructure/services/S3UserProfileUrlService";
import { s3client } from "../../config/s3";
import { WalletRepositoryImpl } from "../wallet/infrastructure/database/repositories/WalletRepositoryImpl";

const userRepository = new UserRepository()
const redisRefreshTokenRepo = new RedisRefreshTokenRepository()
const passwordResetTokenRepo = new PasswordResetTokenRepository()
const walletRepository = new WalletRepositoryImpl()

const passwordService = new PasswordService()
const emailService = new EmailService()
const otpService = new OtpService()
export const jwtService = new JwtService()
const cryptoService = new CryptoService()
const authService = new GoogleAuthService()

const registerUserUsecase = new RegisterUserUsecase(userRepository, passwordService, otpService, emailService, jwtService, walletRepository)
const verifyOtpUsecase = new VerifyOtpUsecase(userRepository, otpService, walletRepository)
const resendOtpUsecase = new ResendOtpUsecase(userRepository, otpService, emailService)
const loginUserUsecase = new LoginUserUsecase(userRepository, passwordService, jwtService, redisRefreshTokenRepo)
const logoutUserUsecase = new LogoutUserUseCase(redisRefreshTokenRepo)
const refreshTokenUsercase = new RefreshTokenUsecase(jwtService, redisRefreshTokenRepo, userRepository)
const otpStatusUseCase = new OtpStatusUsecase(otpService)
const getProfileUseCase = new GetProfileUsecase(userRepository)
const forgotPasswordUsecase = new ForgotPasswordUsecase(userRepository, emailService, cryptoService, passwordResetTokenRepo)
const updatePasswordUsecase = new UpdatePasswordUsecase(userRepository, passwordService, passwordResetTokenRepo, cryptoService)
const verifyResetTokenUsecase = new VerifyResetTokenUsecase(cryptoService, passwordResetTokenRepo)
const signInWithGoogle = new SignInWithGoogleUsecase(authService, userRepository, jwtService, redisRefreshTokenRepo, walletRepository)

const verifyPasswordUsecase = new VerifyPasswordUsecase(userRepository, emailService, cryptoService, passwordResetTokenRepo, passwordService)

const s3UserProfileUrlService = new S3UserProfileUrlService(s3client)

const createProfileUploadUrlUsecase = new CreateProfileUploadUrlUsecase(s3UserProfileUrlService)
const updateUserProfileUsecase = new UpdateUserProfileUsecase(userRepository)

const authController = new AuthController(
    registerUserUsecase,
    verifyOtpUsecase,
    resendOtpUsecase,
    otpStatusUseCase,
    loginUserUsecase,
    logoutUserUsecase,
    refreshTokenUsercase,
    getProfileUseCase,
    forgotPasswordUsecase,
    updatePasswordUsecase,
    verifyResetTokenUsecase,
    signInWithGoogle,
    verifyPasswordUsecase,
    createProfileUploadUrlUsecase,
    updateUserProfileUsecase
)

export const authMiddleware = new AuthMiddleware(jwtService)
export const adminAuthMiddleware = new AdminAuthMiddleware(jwtService)
export const activeProviderMiddleware = new ActiveProviderMiddleware(new ProviderRepository())
export const registrationMiddleware = new RegistrationMiddleware(jwtService)

export const authRoute = createAuthRoutes(authController, authMiddleware, registrationMiddleware)