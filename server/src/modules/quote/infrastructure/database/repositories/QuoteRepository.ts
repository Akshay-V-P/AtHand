

import mongoose from "mongoose";
import { Quote } from "../../../domain/entities/Quote";
import { IQuoteRepository } from "../../../domain/interfaces/IQuoteRepository";
import { QuoteStatus } from "../../../domain/enums/QuoteStatus";
import { QuoteModel } from "../models/QuoteModel";
import ProviderModel from "../../../../provider/infrastructure/database/models/ProviderModel";

export class QuoteRepository implements IQuoteRepository {
    private async resolveTargetProviderIds(providerId: string): Promise<any[]> {
        const targetProviderIds: any[] = [];
        if (mongoose.isValidObjectId(providerId)) {
            const objectId = new mongoose.Types.ObjectId(providerId);
            targetProviderIds.push(objectId);
            try {
                const providerDoc = await ProviderModel.findOne({
                    $or: [{ _id: objectId }, { userId: objectId }],
                })
                    .select("_id userId")
                    .lean();
                if (providerDoc) {
                    targetProviderIds.push(providerDoc._id);
                    if (providerDoc.userId) {
                        targetProviderIds.push(providerDoc.userId);
                    }
                }
            } catch {
                // Ignore lookup errors
            }
        } else {
            targetProviderIds.push(providerId);
        }
        return targetProviderIds;
    }

    private async resolveLegacyProviders(docs: any[]): Promise<Map<string, any>> {
        const resolvedByDocId = new Map<string, any>();
        const missingUserIds = Array.from(
            new Set(
                docs
                    .filter((doc) => !doc.providerId && doc.populated?.("providerId"))
                    .map((doc) => doc.populated("providerId").toString())
                    .filter((id) => mongoose.isValidObjectId(id))
            )
        );
        if (missingUserIds.length === 0) return resolvedByDocId;

        const providers = await ProviderModel.find({
            userId: { $in: missingUserIds.map((id) => new mongoose.Types.ObjectId(id)) },
        });
        const byUserId = new Map<string, any>();
        for (const provider of providers) {
            if (provider.userId) {
                byUserId.set(provider.userId.toString(), provider);
            }
        }

        for (const doc of docs) {
            if (!doc.providerId && doc.populated?.("providerId")) {
                const rawId = doc.populated("providerId").toString();
                resolvedByDocId.set(doc._id.toString(), byUserId.get(rawId) ?? rawId);
            }
        }
        return resolvedByDocId;
    }
    async create(quote: Quote): Promise<Quote> {
        const createdQuote = await QuoteModel.create(quote);
        return this.toEntity(createdQuote);
    }

    async findById(id: string): Promise<Quote | null> {
        const quoteDoc = await QuoteModel.findById(id).populate('requestId');
        if (!quoteDoc) return null;
        return this.toEntity(quoteDoc);
    }

    async update(id: string, quoteData: Partial<Quote>): Promise<Quote | null> {
        const updatedQuote = await QuoteModel.findByIdAndUpdate(id, quoteData, { new: true }).populate('requestId');
        if (!updatedQuote) return null;
        return this.toEntity(updatedQuote);
    }

    async findByProviderId(providerId: string, skip: number = 0, limit: number = 10): Promise<{ data: Quote[], count: number }> {
        const targetProviderIds = await this.resolveTargetProviderIds(providerId);
        const query = { providerId: { $in: targetProviderIds } };
        const count = await QuoteModel.countDocuments(query);
        const quotes = await QuoteModel.find(query)
            .skip(skip)
            .limit(limit)
            .sort({ createdAt: -1 })
            .populate('requestId');

        return {
            data: quotes.map(q => this.toEntity(q)),
            count
        };
    }

    async findByRequestId(requestId: string): Promise<Quote[]> {
        const quotes = await QuoteModel.find({ requestId }).populate('providerId');
        const legacyProviders = await this.resolveLegacyProviders(quotes);
        return quotes.map(q => this.toEntity(q, legacyProviders.get(q._id.toString())));
    }

    private toEntity(doc: any, providerOverride?: any): Quote {
        return new Quote(
            doc.requestId,
            doc.providerId ?? providerOverride,
            doc.estimatedTotal,
            doc.laborCost,
            doc.partsCost,
            doc.estimatedRepairTime,
            doc.technicalNotes,
            doc.status as QuoteStatus,
            doc.includeWarrenty,
            doc._id.toString(),
            doc.createdAt,
            doc.updatedAt
        );
    }
}
