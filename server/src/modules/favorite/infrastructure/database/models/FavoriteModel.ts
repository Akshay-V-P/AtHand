import mongoose, { Document, Schema } from "mongoose";

export interface IFavoriteDocument extends Document {
    userId: mongoose.Types.ObjectId;
    providerId: mongoose.Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

const FavoriteSchema = new Schema<IFavoriteDocument>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        providerId: {
            type: Schema.Types.ObjectId,
            ref: "Provider",
            required: true,
            index: true,
        },
    },
    {
        timestamps: true,
    }
);

FavoriteSchema.index({ userId: 1, providerId: 1 }, { unique: true });
FavoriteSchema.index({ userId: 1, createdAt: -1 });

export const FavoriteModel = mongoose.model<IFavoriteDocument>("Favorite", FavoriteSchema);
