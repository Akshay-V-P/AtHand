import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { HttpStatus } from "../../../../shared/enums/HttpStatus";
import { AppError } from "../../../../shared/errors/AppError";
import {
    CreateUploadUrlResponse,
    IImageUrlService,
} from "../../../provider/domain/services/IImageUrlService";
import { CreateChatUploadUrlDTO } from "../dtos/ChatDTOs";

const ALLOWED_CHAT_IMAGE_TYPES = new Set([
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "image/gif",
]);

export class CreateChatUploadUrlUseCase
    implements IUsecase<CreateChatUploadUrlDTO, CreateUploadUrlResponse>
{
    constructor(private readonly mediaService: IImageUrlService) {}

    async execute(data: CreateChatUploadUrlDTO): Promise<CreateUploadUrlResponse> {
        const normalizedType = data.fileType.trim().toLowerCase();
        if (!ALLOWED_CHAT_IMAGE_TYPES.has(normalizedType)) {
            throw new AppError(
                "Only JPEG, PNG, WEBP, and GIF image attachments are supported",
                HttpStatus.BAD_REQUEST
            );
        }

        const result = await this.mediaService.createUploadUrl(
            data.fileName.trim(),
            normalizedType
        );
        if (!result) {
            throw new AppError(
                "Unable to create upload URL",
                HttpStatus.INTERNAL_SERVER_ERROR
            );
        }

        return result;
    }
}
