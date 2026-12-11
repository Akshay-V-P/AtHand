import { JwtPayload, RegTokenPayload } from "../modules/auth/domain/services/ITokenService";
import { ProviderStatus } from "../modules/provider/domain/enums/ProviderStatus";

export interface AuthenticatedProvider {
    id: string;
    userId: string;
    status: ProviderStatus;
}

declare global{
    namespace Express{
        interface Request{
            user?: JwtPayload;
            registration?: RegTokenPayload;
            provider?: AuthenticatedProvider;
        }
    }
}

export {}