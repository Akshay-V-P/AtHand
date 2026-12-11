import { NextFunction, Request, Response } from "express";
import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { ResponseHandler } from "../../../../shared/presentation/ResponseHandler";
import { CreateUploadUrlResponse } from "../../../provider/domain/services/IImageUrlService";
import { GetProfileDto } from "../../application/dto/GetProfileDto";
import { LoginDto } from "../../application/dto/LoginDto";
import { LoginResponseDto } from "../../application/dto/LoginResponseDto";
import { LogoutDto } from "../../application/dto/LogoutDto";
import { OtpVerifyDto } from "../../application/dto/OtpVerifyDto";
import { RegisterDto } from "../../application/dto/RegisterDto";
import { RegisterResponseDto } from "../../application/dto/RegisterResponseDto";
import { ResendOtpDto } from "../../application/dto/ResendOtpDto";
import { UpdatePasswordDto } from "../../application/dto/UpdatePasswordDto";
import { VerifyPasswordDto } from "../../application/dto/VerifyPasswordDto";
import { CreateProfileUploadUrlDto } from "../../application/usecases/CreateProfileUploadUrlUsecase";
import { UpdateUserProfileDto } from "../../application/usecases/UpdateUserProfileUsecase";
import { User } from "../../domain/entities/User";
import { AuthContext } from "../../domain/enum/AuthContext";
import { AUTH_MESSAGES } from "../constants/authMessage";

export class AuthController {
    constructor(
        private readonly registerUseCase: IUsecase<RegisterDto, RegisterResponseDto>,
        private readonly verifyOtpUseCase: IUsecase<OtpVerifyDto, void>,
        private readonly resendOtpUseCase: IUsecase<ResendOtpDto, void>,
        private readonly otpStatusUseCase: IUsecase<string, object>,
        private readonly loginUserUseCase: IUsecase<LoginDto, LoginResponseDto>,
        private readonly logoutUserUseCase: IUsecase<LogoutDto, void>,
        private readonly refreshTokenUseCase: IUsecase<string, string>,
        private readonly getProfileUseCase: IUsecase<string, GetProfileDto | null>,
        private readonly forgotPasswordUsecase: IUsecase<string, void>,
        private readonly updatePasswordUsecase: IUsecase<UpdatePasswordDto, void>,
        private readonly verifyResetTokenUsecase: IUsecase<string, void>,
        private readonly signInWithGoogleUsecase: IUsecase<string, LoginResponseDto>,
        private readonly verifyPasswordUsecase: IUsecase<VerifyPasswordDto, void>,
        private readonly createUploadUrlUsecase: IUsecase<
            CreateProfileUploadUrlDto,
            CreateUploadUrlResponse
        >,
        private readonly updateUserProfileUsecase: IUsecase<
            UpdateUserProfileDto,
            Omit<User, "password">
        >
    ) {}

    private async handleRefreshWithCookies(
        req: Request,
        res: Response,
        next: NextFunction,
        refreshCookieName: string,
        accessCookieName: string
    ): Promise<void> {
        try {
            const refreshToken = req.cookies[refreshCookieName];
            if (!refreshToken) {
                ResponseHandler.error(res, HttpStatus.UNAUTHORIZED, AUTH_MESSAGES.UNAUTHORIZED);
                return;
            }
            const newAccessToken = await this.refreshTokenUseCase.execute(refreshToken);
            res.cookie(accessCookieName, newAccessToken, {
                httpOnly: true,
                sameSite: "lax",
                secure: false,
                maxAge: 15 * 60 * 1000,
            });
            ResponseHandler.success(res, HttpStatus.OK, AUTH_MESSAGES.ACCESS_TOKEN_REFRESHED);
        } catch (error) {
            next(error);
        }
    }

    signup = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const dto: RegisterDto = req.body;
            const registered = await this.registerUseCase.execute(dto);

            const isProduction = process.env.NODE_ENV === "production";

            res.cookie("registrationToken", registered.registrationToken, {
                httpOnly: true,
                secure: isProduction,
                sameSite: isProduction ? "none" : "lax",
                maxAge: 15 * 60 * 60 * 1000,
            });
            if (!registered.newRegister) {
                ResponseHandler.success(
                    res,
                    HttpStatus.OK,
                    AUTH_MESSAGES.USER_ALREADY_EXISTS_VERIFY
                );
                return;
            }
            ResponseHandler.success(res, HttpStatus.OK, AUTH_MESSAGES.OTP_SENT);
        } catch (error) {
            next(error);
        }
    };

    verifyOtp = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            if (!req.registration) {
                ResponseHandler.error(res, HttpStatus.UNAUTHORIZED, AUTH_MESSAGES.SESSION_EXPIRED);
                return;
            }
            const dto: OtpVerifyDto = {
                email: req.registration.email,
                otp: req.body.otp,
            };
            await this.verifyOtpUseCase.execute(dto);
            res.clearCookie("registrationToken", {
                httpOnly: true,
                secure: false,
                sameSite: "lax",
            });
            ResponseHandler.success(res, HttpStatus.OK, AUTH_MESSAGES.OTP_VERIFIED);
        } catch (error) {
            next(error);
        }
    };

    otpStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            if (!req.registration) {
                ResponseHandler.error(res, HttpStatus.UNAUTHORIZED, AUTH_MESSAGES.UNAUTHORIZED);
                return;
            }
            const data = await this.otpStatusUseCase.execute(req.registration?.email);

            ResponseHandler.success(res, HttpStatus.OK, AUTH_MESSAGES.OTP_STATUS, data);
        } catch (error) {
            next(error);
        }
    };

    resendOtp = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            if (!req.registration) {
                ResponseHandler.error(res, HttpStatus.UNAUTHORIZED, AUTH_MESSAGES.SESSION_EXPIRED);
                return;
            }
            const dto: ResendOtpDto = req.registration;
            await this.resendOtpUseCase.execute(dto);
            const data = await this.otpStatusUseCase.execute(req.registration.email);
            ResponseHandler.success(res, HttpStatus.OK, AUTH_MESSAGES.OTP_RESENT, data);
        } catch (error) {
            next(error);
        }
    };

    login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const dto: LoginDto = req.body;
            let hasAccessToken = req.cookies.accessToken;
            if (dto.context == AuthContext.ADMIN) {
                hasAccessToken = req.cookies.adminAccessToken;
            }

            if (hasAccessToken) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, AUTH_MESSAGES.SESSION_EXISTS);
                return;
            }

            const data = await this.loginUserUseCase.execute(dto);
            const { refreshToken, accessToken, ...responseData } = data;

            let refreshTokenName = "refreshToken";
            let accessTokenName = "accessToken";

            if (dto.context == AuthContext.ADMIN) {
                refreshTokenName = "adminRefreshToken";
                accessTokenName = "adminAccessToken";
            }

            const isProduction = process.env.NODE_ENV === "production";

            res.cookie(refreshTokenName, refreshToken, {
                httpOnly: true,
                secure: isProduction,
                sameSite: isProduction ? "none" : "lax",
                maxAge: 7 * 24 * 60 * 60 * 1000,
            });
            res.cookie(accessTokenName, accessToken, {
                httpOnly: true,
                secure: isProduction,
                sameSite: isProduction ? "none" : "lax",
                maxAge: 15 * 60 * 1000,
            });
            ResponseHandler.success(res, HttpStatus.OK, AUTH_MESSAGES.LOGIN_SUCCESS, responseData);
        } catch (error) {
            next(error);
        }
    };

    logout = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { context } = req.body;
            if (!req.user) {
                ResponseHandler.error(res, HttpStatus.UNAUTHORIZED, AUTH_MESSAGES.UNAUTHORIZED);
                return;
            }
            await this.logoutUserUseCase.execute({
                id: req.user.id,
                sessionId: req.user.sessionId,
                context,
            });

            let refreshTokenName = "refreshToken";
            let accessTokenName = "accessToken";

            if (context == AuthContext.ADMIN) {
                refreshTokenName = "adminRefreshToken";
                accessTokenName = "adminAccessToken";
            }

            const isProduction = process.env.NODE_ENV === "production";

            res.clearCookie(refreshTokenName, {
                httpOnly: true,
                secure: isProduction,
                sameSite: isProduction ? "none" : "lax",
            });
            res.clearCookie(accessTokenName, {
                httpOnly: true,
                secure: isProduction,
                sameSite: isProduction ? "none" : "lax",
            });
            ResponseHandler.success(res, HttpStatus.OK, AUTH_MESSAGES.LOGOUT_SUCCESS);
        } catch (error) {
            next(error);
        }
    };

    refresh = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        await this.handleRefreshWithCookies(req, res, next, "refreshToken", "accessToken");
    };

    adminRefresh = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        await this.handleRefreshWithCookies(
            req,
            res,
            next,
            "adminRefreshToken",
            "adminAccessToken"
        );
    };

    me = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const user = await this.getProfileUseCase.execute(req.user?.id!);
            if (!user) {
                ResponseHandler.error(res, HttpStatus.NOT_FOUND, AUTH_MESSAGES.USER_NOT_FOUND);
                return;
            }
            ResponseHandler.success(res, HttpStatus.OK, AUTH_MESSAGES.STATE_REFRESHED, user);
        } catch (error) {
            next(error);
        }
    };

    forgotPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            if (!req.body?.email) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, AUTH_MESSAGES.PROVIDE_EMAIL);
                return;
            }
            await this.forgotPasswordUsecase.execute(req.body.email);
            ResponseHandler.success(res, HttpStatus.OK, AUTH_MESSAGES.LINK_SENT);
        } catch (error) {
            next(error);
        }
    };

    updatePassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { password, token } = req.body;

            if (!token) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, AUTH_MESSAGES.INVALID_LINK);
                return;
            }
            if (!password || password.trim().length < 8) {
                ResponseHandler.error(
                    res,
                    HttpStatus.BAD_REQUEST,
                    AUTH_MESSAGES.NEWPASSWORD_REQUIRED
                );
                return;
            }
            await this.updatePasswordUsecase.execute({ token, newPassword: password });
            res.clearCookie("refreshToken", {
                httpOnly: true,
                sameSite: "lax",
                secure: false,
            });
            res.clearCookie("accessToken", {
                httpOnly: true,
                sameSite: "lax",
                secure: false,
            });
            ResponseHandler.success(res, HttpStatus.OK, AUTH_MESSAGES.PASSWORD_UPDATED);
        } catch (error) {
            next(error);
        }
    };

    verifyResetToken = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { token } = req.body;
            console.log(token);
            if (!token) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, AUTH_MESSAGES.INVALID_TOKEN);
                return;
            }
            await this.verifyResetTokenUsecase.execute(token);
            ResponseHandler.success(res, HttpStatus.OK, AUTH_MESSAGES.SESSION_EXISTS);
        } catch (error) {
            next(error);
        }
    };

    google = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const { token } = req.body;
            if (!token) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, AUTH_MESSAGES.INVALID_TOKEN);
                return;
            }
            const data = await this.signInWithGoogleUsecase.execute(token);
            const { refreshToken, accessToken, ...responseData } = data;
            res.cookie("refreshToken", refreshToken, {
                httpOnly: true,
                secure: false,
                sameSite: "lax",
                maxAge: 7 * 24 * 60 * 60 * 1000,
            });
            res.cookie("accessToken", accessToken, {
                httpOnly: true,
                secure: false,
                sameSite: "lax",
                maxAge: 15 * 60 * 1000,
            });
            console.log(responseData);
            ResponseHandler.success(res, HttpStatus.OK, AUTH_MESSAGES.LOGIN_SUCCESS, responseData);
        } catch (error) {
            next(error);
        }
    };

    verifyPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            if (!req.body?.email || !req.body?.password) {
                ResponseHandler.error(res, HttpStatus.BAD_REQUEST, AUTH_MESSAGES.PROVIDE_EMAIL);
                return;
            }
            await this.verifyPasswordUsecase.execute({
                email: req.body.email,
                password: req.body.password,
            });
            ResponseHandler.success(res, HttpStatus.OK, AUTH_MESSAGES.LINK_SENT);
        } catch (error) {
            next(error);
        }
    };

    createProfileUploadUrl = async (
        req: Request,
        res: Response,
        next: NextFunction
    ): Promise<void> => {
        try {
            const { fileName, fileType } = req.body;
            if (!fileName || !fileType) {
                ResponseHandler.error(
                    res,
                    HttpStatus.BAD_REQUEST,
                    "File name and type are required"
                );
                return;
            }
            const data = await this.createUploadUrlUsecase.execute({ fileName, fileType });
            ResponseHandler.success(
                res,
                HttpStatus.OK,
                "File upload URL generated successfully",
                data
            );
        } catch (error) {
            next(error);
        }
    };

    updateProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
        try {
            const user = req.user;
            if (!user) {
                ResponseHandler.error(res, HttpStatus.UNAUTHORIZED, "User not authenticated");
                return;
            }

            const { name, phone, profilePhotoUrl } = req.body;

            const updatedUser = await this.updateUserProfileUsecase.execute({
                id: user.id as string,
                name,
                phone,
                profilePhotoUrl,
            });

            ResponseHandler.success(res, HttpStatus.OK, "Profile updated successfully", {
                user: updatedUser,
            });
        } catch (error) {
            next(error);
        }
    };
}
