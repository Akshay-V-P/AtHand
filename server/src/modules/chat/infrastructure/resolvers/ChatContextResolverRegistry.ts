import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { AppError } from "../../../../shared/errors/AppError";
import { ChatContextType } from "../../domain/enums/ChatContextType";
import { IChatContextResolver } from "../../domain/services/IChatContextResolver";

export class ChatContextResolverRegistry {
    private readonly resolvers: IChatContextResolver[];

    constructor(resolvers: IChatContextResolver[]) {
        this.resolvers = [...resolvers];
    }

    register(resolver: IChatContextResolver): void {
        this.resolvers.push(resolver);
    }

    getResolver(contextType: ChatContextType): IChatContextResolver {
        const resolver = this.resolvers.find((item) => item.supports(contextType));
        if (!resolver) {
            throw new AppError(
                `Unsupported chat context type: ${contextType}`,
                HttpStatus.BAD_REQUEST
            );
        }
        return resolver;
    }
}
