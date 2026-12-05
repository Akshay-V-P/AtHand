

import { PaginatedResult } from "../../../../../shared/application/dtos/PaginatedResultDTO";
import { BaseRepository } from "../../../../../shared/infrastructure/database/BaseRepository";
import { GetCategoriesDTO } from "../../../application/dtos/GetCategoriesDTO";
import { Category } from "../../../domain/entities/Category";
import { CategoryStatus } from "../../../domain/enums/CategoryStatus";
import { ICategoryRepository, PublicCategoryItem } from "../../../domain/repositories/ICategoryRepository";
import { CategoryMapper } from "../mappers/CategoryMapper";
import CategoryModel, {
    CategorySchemaType
} from "../models/CategoryModel";


export class CategoryRepository
    extends BaseRepository<CategorySchemaType>
    implements ICategoryRepository {

    constructor() {
        super(CategoryModel);
    }

    async create(category: Category): Promise<Category> {

        const document = await this.createDocument({
            name: category.name,
            description: category.description,
            commissionPercentage: category.commissionPercentage,
            slug: category.slug,
            icon: category.icon,
            status: category.status,
            minTravelFee: category.minTravelFee,
            maxTravelFee: category.maxTravelFee,
            minDiagnosticFee: category.minDiagnosticFee,
            maxDiagnosticFee: category.maxDiagnosticFee,
        });

        return CategoryMapper.toDomain(document);
    }

    async findById(id: string): Promise<Category | null> {

        const document = await this.findDocumentById(id);

        if (!document) {
            return null;
        }

        return CategoryMapper.toDomain(document);
    }

    async findBySlug(slug: string): Promise<Category | null> {

        const document = await this.model.findOne({ slug });

        if (!document) {
            return null;
        }

        return CategoryMapper.toDomain(document);
    }


    async findAll(options: GetCategoriesDTO): Promise<PaginatedResult<Category>> {

        const {
            page,
            limit,
            search,
            status
        } = options;

        const skip = (page - 1) * limit;

        const filter: Record<string, unknown> = {};

        if (status) {
            filter.status = status;
        }

        if (search) {
            filter.name = {
                $regex: search,
                $options: "i"
            };
        }

        const [documents, totalItems] = await Promise.all([
            this.model
                .find(filter)
                .skip(skip)
                .limit(limit)
                .sort({ createdAt: -1 }),

            this.model.countDocuments(filter)
        ]);

        return {
            items: documents.map(
                document => CategoryMapper.toDomain(document)
            ),
            totalItems,
            page,
            limit,
            totalPages: Math.ceil(
                totalItems / limit
            )
        };
    }

    async update(category: Category): Promise<Category | null> {

        if (!category.id) {
            throw new Error("Category ID is required");
        }

        const document =
            await this.updateDocument(
                category.id,
                {
                    name: category.name,
                    description: category.description,
                    commissionPercentage:
                        category.commissionPercentage,
                    slug: category.slug,
                    icon: category.icon,
                    minTravelFee: category.minTravelFee,
                    maxTravelFee: category.maxTravelFee,
                    minDiagnosticFee: category.minDiagnosticFee,
                    maxDiagnosticFee: category.maxDiagnosticFee,
                }
            );

        if (!document) {
            return null;
        }

        return CategoryMapper.toDomain(document);
    }

    async updateStatus(id: string, status: CategoryStatus): Promise<Category | null> {

        const document =
            await this.updateDocument(
                id,
                { status }
            );

        if (!document) {
            return null;
        }

        return CategoryMapper.toDomain(document);
    }

    async findActiveForDropdown(): Promise<{ id: string, name: string }[]> {
        const documents = await this.model
            .find({ status: CategoryStatus.ACTIVE })
            .select('name _id')
            .sort({ name: 1 })
            .lean();

        return documents.map(doc => ({
            id: doc._id.toString(),
            name: doc.name
        }));
    }

    async findActivePublicCategories(): Promise<PublicCategoryItem[]> {
        const results = await this.model.aggregate([
            { $match: { status: CategoryStatus.ACTIVE } },
            {
                $lookup: {
                    from: "providers",
                    let: { catId: "$_id" },
                    pipeline: [
                        {
                            $match: {
                                $expr: { $eq: ["$serviceCategory", "$$catId"] },
                                status: "ACTIVE",
                            },
                        },
                        { $project: { _id: 1 } },
                    ],
                    as: "activeProviders",
                },
            },
            {
                $project: {
                    _id: 0,
                    id: { $toString: "$_id" },
                    name: 1,
                    slug: 1,
                    description: 1,
                    icon: 1,
                    expertCount: { $size: "$activeProviders" },
                },
            },
            { $sort: { expertCount: -1, name: 1 } },
        ]).exec();

        return results.map((doc) => ({
            id: doc.id,
            name: doc.name,
            slug: doc.slug || "",
            description: doc.description,
            icon: doc.icon,
            expertCount: doc.expertCount || 0,
        }));
    }
}