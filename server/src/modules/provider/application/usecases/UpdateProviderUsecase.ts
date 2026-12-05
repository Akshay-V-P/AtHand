import { IUsecase } from "../../../../shared/application/interfaces/IUsecase";
import { BadRequestError } from "../../../../shared/errors/BadRequestError";
import { ConflictError } from "../../../../shared/errors/ConflictError";
import { NotFoundError } from "../../../../shared/errors/NotFoundError";
import { UnauthorizedError } from "../../../../shared/errors/UnauthorizedError";
import { ICategoryRepository } from "../../../category/domain/repositories/ICategoryRepository";
import { Provider } from "../../domain/entities/Provider";
import { IProviderRepository } from "../../domain/repositories/IProviderRepository";
import { UpdateProviderDto } from "../dtos/UpdateProviderDto";

export class UpdateProviderUsecase implements IUsecase<UpdateProviderDto, Provider> {
    constructor(
        private readonly providerRepo: IProviderRepository,
        private readonly categoryRepo?: ICategoryRepository,
    ) { }

    async execute(data: UpdateProviderDto): Promise<Provider> {
        const existing = await this.providerRepo.findById(data.id);
        if (!existing) throw new NotFoundError("Provider not found");

        if (data.actorUserId && existing.userId.toString() !== data.actorUserId.toString()) {
            throw new UnauthorizedError("Unauthorized: You can only configure your own provider profile");
        }

        if (data.updateData.email && data.updateData.email !== existing.email) {
            const duplicate = await this.providerRepo.findByEmail(data.updateData.email);
            if (duplicate && duplicate.id !== existing.id) {
                throw new ConflictError("Email is already in use by another provider");
            }
        }

        if (
            data.updateData.serviceRadius !== undefined &&
            (data.updateData.serviceRadius < 1 || data.updateData.serviceRadius > 30)
        ) {
            throw new BadRequestError("Service radius must be between 1 and 30 km");
        }

        const isPricingUpdated =
            data.updateData.offersOnsite !== undefined ||
            data.updateData.travelFee !== undefined ||
            data.updateData.defaultDiagnosticFee !== undefined;

        const updatePayload = { ...data.updateData };

        if (isPricingUpdated) {
            let minTravelFee = 0;
            let maxTravelFee = 5000;
            let minDiagnosticFee = 0;
            let maxDiagnosticFee = 5000;

            const rawCat = updatePayload.serviceCategory ?? existing.serviceCategory;
            const categoryId =
                typeof rawCat === "object" && rawCat !== null
                    ? (rawCat as any)?._id?.toString() || (rawCat as any)?.id?.toString()
                    : rawCat?.toString();

            if (categoryId && this.categoryRepo) {
                const category = await this.categoryRepo.findById(categoryId);
                if (category) {
                    minTravelFee = category.minTravelFee ?? 0;
                    maxTravelFee = category.maxTravelFee ?? 5000;
                    minDiagnosticFee = category.minDiagnosticFee ?? 0;
                    maxDiagnosticFee = category.maxDiagnosticFee ?? 5000;
                }
            }

            const effectiveOffersOnsite =
                updatePayload.offersOnsite !== undefined
                    ? Boolean(updatePayload.offersOnsite)
                    : Boolean(existing.offersOnsite);

            if (updatePayload.offersOnsite !== undefined) {
                updatePayload.offersOnsite = effectiveOffersOnsite;
            }

            if (effectiveOffersOnsite) {
                const rawTravel =
                    updatePayload.travelFee !== undefined
                        ? Number(updatePayload.travelFee)
                        : Number(existing.travelFee ?? 0);

                if (typeof rawTravel !== "number" || isNaN(rawTravel) || !isFinite(rawTravel) || rawTravel <= 0) {
                    throw new BadRequestError("A valid onsite travel fee greater than ₹0 is required when offering onsite services");
                }
                if (rawTravel < minTravelFee || rawTravel > maxTravelFee) {
                    throw new BadRequestError(
                        `Onsite travel fee must be between ₹${minTravelFee} and ₹${maxTravelFee} for your service category`
                    );
                }
                updatePayload.travelFee = Math.round(rawTravel * 100) / 100;
            } else {
                // Non-onsite providers do not apply onsite travel fee
                if (updatePayload.travelFee !== undefined) {
                    const rawTravel = Number(updatePayload.travelFee);
                    if (isNaN(rawTravel) || !isFinite(rawTravel) || rawTravel < 0) {
                        throw new BadRequestError("Travel fee cannot be negative");
                    }
                }
                updatePayload.travelFee = 0;
            }

            if (updatePayload.defaultDiagnosticFee !== undefined) {
                const rawDiag = Number(updatePayload.defaultDiagnosticFee);
                if (typeof rawDiag !== "number" || isNaN(rawDiag) || !isFinite(rawDiag) || rawDiag < 0) {
                    throw new BadRequestError("Default diagnostic fee must be a valid non-negative number");
                }
                if (rawDiag < minDiagnosticFee || rawDiag > maxDiagnosticFee) {
                    throw new BadRequestError(
                        `Default diagnostic fee must be between ₹${minDiagnosticFee} and ₹${maxDiagnosticFee} for your service category`
                    );
                }
                updatePayload.defaultDiagnosticFee = Math.round(rawDiag * 100) / 100;
            }
        }

        const provider = await this.providerRepo.update(data.id, updatePayload);
        if (!provider) throw new NotFoundError("Provider not found");
        return provider;
    }
}
