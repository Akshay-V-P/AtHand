import crypto from "crypto";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
    CreateUploadUrlResponse,
    IImageUrlService,
} from "../../../provider/domain/services/IImageUrlService";
import { createDisplayUrl } from "../../../../shared/infrastructure/services/s3.service";

export class S3TicketMediaService implements IImageUrlService {
    constructor(private readonly client: S3Client) {}

    async createUploadUrl(
        fileName: string,
        fileType: string
    ): Promise<CreateUploadUrlResponse> {
        const sanitizedName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
        const key = `ticket/evidence/${crypto.randomUUID()}-${sanitizedName}`;

        const command = new PutObjectCommand({
            Bucket: process.env.AWS_BUCKET_NAME,
            Key: key,
            ContentType: fileType,
        });

        const uploadUrl = await getSignedUrl(this.client, command, {
            expiresIn: 300,
        });

        return { uploadUrl, key };
    }

    async createDisplayUrl(key: string): Promise<string | null> {
        return createDisplayUrl(key);
    }
}
