import mongoose, {InferSchemaType} from "mongoose";
import { ProviderStatus } from "../../../domain/enums/ProviderStatus";

const ProviderSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Types.ObjectId,
        required:true
    },

    businessName: {
        type: String,
        required:true
    },

    contactPerson: {
        type: String,
        required:true
    },

    phone: {
        type: String,
        required:true
    },

    email: {
        type: String,
        required: true,
        unique:true
    },

    serviceCategory: {
        type: mongoose.Types.ObjectId,
        ref: "Categories",
        required:true
    },

    experience: {
        type: Number,
        default:0
    },

    status: {
        type: String,
        enum:["DRAFT", "PENDING", "APPROVED", "ACTIVE", "BLOCKED"],
        default: ProviderStatus.PENDING,
        required:true
    },

    location: {
        address: {
            street: String,
            city: String,
            district: String,
            state: String,
            pincode:String
        },
        coordinates: {
            type: {
                type: String,
                enum: ["Point"],
                default:"Point"
            },
            coordinates: {
                type: [Number],
                required:true
            }
        }
    },

    serviceRadius: {
        type: Number,
        required: true,
        default:2
    },

    averageRating: {
        type: Number,
        default:1,
        min: 0,
        max: 5,
    },

    totalReviews: {
        type: Number,
        default:0
    },

    completedJobs: {
        type: Number,
        default:0
    },

    about: {
        type: String,
        trim: true
    },

    availability: {
        days: {
            type: [String],
            default: ["M", "T", "W", "T2", "F", "S"]
        },
        startTime: {
            type: String,
            default: "9:00 am"
        },
        endTime: {
            type: String,
            default: "6:00 pm"
        }
    },

    avgResponseTime: {
        type: String,
        default: "15 Min"
    },
    profileViews: {
        type: Number,
        default: 0,
        min: 0
    },
    offersOnsite: {
        type: Boolean,
        default: false
    },
    travelFee: {
        type: Number,
        default: 0,
        min: 0
    },
    defaultDiagnosticFee: {
        type: Number,
        default: 0,
        min: 0
    }

}, {
    timestamps:true
})

ProviderSchema.index({
    "location.coordinates":"2dsphere"
})

export type ProviderSchemaType = InferSchemaType<typeof ProviderSchema>

export default mongoose.model<ProviderSchemaType>("Provider", ProviderSchema)