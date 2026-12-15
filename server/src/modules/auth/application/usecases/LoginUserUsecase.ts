import { BadRequestError } from "../../../../shared/errors/BadRequestError";
import { NotFoundError } from "../../../../shared/errors/NotFoundError";
import { UnauthorizedError } from "../../../../shared/errors/UnauthorizedError";
import { AppError } from "../../../../shared/errors/AppError";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { AuthContext } from "../../domain/enum/AuthContext";
import { UserRole } from "../../domain/enum/UserRole";
import { UserStatus } from "../../domain/enum/UserStatus";
import { IRefreshTokenRepository } from "../../domain/repositories/IRefreshTokenRepository";
import { IUserRepository } from "../../domain/repositories/IUserRepository";
import { IPasswordService } from "../../domain/services/IPasswordService";
import { ITokenService } from "../../domain/services/ITokenService";
import { LoginDto } from "../dto/LoginDto";
import { LoginResponseDto } from "../dto/LoginResponseDto";
import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";

export class LoginUserUsecase implements IUsecase<LoginDto, LoginResponseDto>{
    constructor(
        private readonly userRepository: IUserRepository,
        private readonly passwordService: IPasswordService,
        private readonly jwtService: ITokenService,
        private readonly redisRefreshTokenService:IRefreshTokenRepository
    ) { }
    
    async execute(dto: LoginDto): Promise<LoginResponseDto>{
        const user = await this.userRepository.findByEmail(dto.email)
        if (!user) throw new NotFoundError("User not found, Please regiser user")
        if (user.status === UserStatus.BLOCKED) throw new UnauthorizedError("User blocked")
        
        if (!user.isVerified) throw new UnauthorizedError("Account verification required") // checking is verified

        if(!user.password) throw new BadRequestError("Please login using another method")
        
        const matchPassword = await this.passwordService.compare(dto.password, user.password!)
        if (!matchPassword) throw new BadRequestError("Incorrect Password")

        if (dto.context === AuthContext.ADMIN && !user.role.includes(UserRole.ADMIN)) {
            throw new AppError("Forbidden: Admin access required", HttpStatus.FORBIDDEN);
        }
        const sessionId = crypto.randomUUID()
        const payload = {
            id: user.id!,
            role: user.role,
            sessionId
        }
        
        const accessToken = this.jwtService.generateAccessToken(payload)
        const refreshToken = this.jwtService.generateRefreshToken(payload)

        await this.redisRefreshTokenService.save(user.id!, sessionId, refreshToken)

        return {
            accessToken,
            refreshToken,
            user: {
                id: user.id!,
                name: user.name,
                email: user.email,
                role: user.role,
                googleId: user.googleId!,
                phone:user.phone || "",
                profilePhotoUrl:user.profilePhotoUrl!
            }
        }
    }
}