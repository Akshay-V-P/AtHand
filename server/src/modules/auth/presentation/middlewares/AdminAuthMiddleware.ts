import { NextFunction, Request, Response } from "express";
import { ITokenService } from "../../domain/services/ITokenService";
import { UserRole } from "../../domain/enum/UserRole";
import { ResponseHandler } from "../../../../shared/presentation/ResponseHandler";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";

/**
 * Enforces admin authentication using the isolated `adminAccessToken` cookie
 * and asserts that the verified token payload includes `UserRole.ADMIN`.
 */
export class AdminAuthMiddleware {
    constructor(private readonly tokenService: ITokenService) {}

    execute = (req: Request, res: Response, next: NextFunction): void => {
        const token = req.cookies?.adminAccessToken;

        if (!token) {
            ResponseHandler.error(res, HttpStatus.UNAUTHORIZED, "Invalid token");
            return;
        }

        try {
            const payload = this.tokenService.verifyAccessToken(token);
            const rawRole = payload?.role as unknown;
            const hasAdminRole = Array.isArray(rawRole)
                ? rawRole.includes(UserRole.ADMIN)
                : rawRole === UserRole.ADMIN;

            if (!hasAdminRole) {
                ResponseHandler.error(
                    res,
                    HttpStatus.FORBIDDEN,
                    "Forbidden: Admin access required"
                );
                return;
            }

            req.user = payload;
            next();
        } catch (error) {
            console.log(error);
            ResponseHandler.error(res, HttpStatus.UNAUTHORIZED, "invalid token");
            return;
        }
    };
}
