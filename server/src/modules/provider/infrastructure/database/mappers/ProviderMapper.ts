import mongoose from "mongoose";
import { Provider } from "../../../domain/entities/Provider";

class ProviderMapper{
    static toDomain(data: any): Provider{
        return new Provider(
            data.userId.toString(),
            data.businessName,
            data.contactPerson,
            data.phone,
            data.email,
            typeof data.serviceCategory == "object"? data.serviceCategory : data.serviceCategory.toString(),
            data.location,
            data.serviceRadius,
            data.status,
            data.experience,
            data.averageRating,
            data.totalReviews ?? data.totalReview ?? 0,
            data.completedJobs,
            data._id.toString(),
            data.about,
            data.availability,
            data.avgResponseTime,
            Boolean(data.offersOnsite),
            typeof data.travelFee === "number" ? data.travelFee : 0,
            typeof data.defaultDiagnosticFee === "number" ? data.defaultDiagnosticFee : 0,
        )
    }

    static toMongoose(data: any) {
        return {
            ...data,
            userId: new mongoose.Types.ObjectId(data.userId),
            serviceCategory: new mongoose.Types.ObjectId(data.serviceCategory)
        }
    }
}

export default ProviderMapper