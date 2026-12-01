import { z } from "zod";
import { ChatMessageType } from "../../domain/enums/ChatMessageType";

export const sendMessageSchema = z
    .object({
        content: z.string().max(4000, "Message is too long").optional().default(""),
        messageType: z
            .enum([ChatMessageType.TEXT, ChatMessageType.IMAGE])
            .optional(),
        attachments: z
            .array(
                z.object({
                    key: z.string().min(1, "Attachment key is required"),
                    fileName: z.string().max(255).optional(),
                    mimeType: z.string().max(100).optional(),
                })
            )
            .max(5, "Maximum 5 attachments allowed per message")
            .optional(),
        clientMessageId: z.string().min(1).max(100).optional(),
    })
    .refine(
        (val) =>
            Boolean(val.content?.trim()) ||
            Boolean(val.attachments && val.attachments.length > 0),
        {
            message: "Message content or at least one attachment is required",
        }
    );

export const chatUploadUrlSchema = z.object({
    fileName: z.string().min(1, "File name is required").max(255),
    fileType: z.string().min(1, "File type is required").max(100),
});
