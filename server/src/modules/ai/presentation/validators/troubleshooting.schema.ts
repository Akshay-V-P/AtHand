import { z } from "zod";

const coordinatesSchema = z.object({
    type: z.literal("Point").default("Point"),
    coordinates: z.tuple([
        z.number().min(-180).max(180),
        z.number().min(-90).max(90),
    ]),
});

const strictAddressSchema = z.object({
    houseName: z.string().trim().min(1, "House / building name is required"),
    area: z.string().trim().min(1, "Area / street is required"),
    city: z.string().trim().min(1, "City is required"),
    state: z.string().trim().min(1, "State is required"),
    pincode: z.string().trim().min(1, "Pincode is required"),
    coordinates: coordinatesSchema,
});

const partialAddressSchema = z.object({
    houseName: z.string().trim().default(""),
    area: z.string().trim().default(""),
    city: z.string().trim().default(""),
    state: z.string().trim().default(""),
    pincode: z.string().trim().default(""),
    coordinates: coordinatesSchema.default({
        type: "Point",
        coordinates: [76.2673, 9.9312],
    }),
});

export const sendTroubleshootingMessageSchema = z.object({
    message: z
        .string()
        .trim()
        .min(1, "Message is required")
        .max(4000, "Message is too long"),
    sessionId: z
        .string()
        .trim()
        .min(1, "Session ID is required")
        .max(128, "Session ID is invalid"),
});

export const updateTroubleshootingDraftSchema = z.object({
    draft: z
        .object({
            title: z.string().trim().min(1).max(200).optional(),
            description: z.string().trim().min(1).max(4000).optional(),
            categoryId: z.string().trim().min(1).nullable().optional(),
            categoryName: z.string().trim().nullable().optional(),
            productBrand: z.string().trim().max(120).optional(),
            productModel: z.string().trim().max(120).optional(),
        })
        .optional()
        .default({}),
    formState: z
        .object({
            selectedAddressId: z.string().trim().optional(),
            address: partialAddressSchema.optional(),
            urgency: z.enum(["LOW", "NORMAL", "HIGH", "EMERGENCY"]).optional(),
            serviceMode: z
                .enum(["ONSITE", "WORKSHOP", "COLLECTION_AND_RETURN"])
                .optional(),
            preferredDate: z.string().trim().optional(),
            preferredTimeSlot: z.string().trim().max(120).optional(),
            media: z.array(z.string().trim()).max(10).optional(),
        })
        .nullable()
        .optional(),
});

export const submitTroubleshootingServiceRequestSchema = z.object({
    sessionId: z.string().trim().min(1).max(128).optional(),
    title: z.string().trim().min(1, "Title is required").max(200),
    description: z.string().trim().min(1, "Description is required").max(4000),
    categoryId: z.string().trim().min(1, "Category is required"),
    productBrand: z.string().trim().max(120).optional().default(""),
    productModel: z.string().trim().max(120).optional().default(""),
    address: strictAddressSchema,
    urgency: z.enum(["LOW", "NORMAL", "HIGH", "EMERGENCY"]).default("NORMAL"),
    serviceMode: z
        .enum(["ONSITE", "WORKSHOP", "COLLECTION_AND_RETURN"])
        .default("ONSITE"),
    preferredDate: z.string().trim().optional(),
    preferredTimeSlot: z.string().trim().max(120).optional(),
    media: z.array(z.string().trim()).max(10).optional().default([]),
    selectedAddressId: z.string().trim().optional(),
});
