import { isValidObjectId, Types } from "mongoose";
import { createDisplayUrl } from "../../../../shared/infrastructure/services/s3.service";
import { UserRole } from "../../../auth/domain/enum/UserRole";
import { UserStatus } from "../../../auth/domain/enum/UserStatus";
import UserModel from "../../../auth/infrastructure/database/models/UserModel";
import ProviderModel from "../../../provider/infrastructure/database/models/ProviderModel";
import {
    ITicketUserDirectory,
    TicketUserSummary,
} from "../../application/ports/ITicketUserDirectory";

const resolveAvatarUrl = async (keyOrUrl?: string | null): Promise<string | null> => {
    if (!keyOrUrl) return null;
    if (
        keyOrUrl.startsWith("http://") ||
        keyOrUrl.startsWith("https://") ||
        keyOrUrl.startsWith("data:")
    ) {
        return keyOrUrl;
    }
    try {
        return await createDisplayUrl(keyOrUrl);
    } catch {
        return null;
    }
};

export class TicketUserDirectoryService implements ITicketUserDirectory {
    async getUserSummaries(
        userIds: string[]
    ): Promise<Map<string, TicketUserSummary>> {
        const validIds = Array.from(
            new Set(userIds.filter((id) => isValidObjectId(id)))
        ).map((id) => new Types.ObjectId(id));

        const result = new Map<string, TicketUserSummary>();
        if (validIds.length === 0) return result;

        const [users, providers] = await Promise.all([
            UserModel.find({ _id: { $in: validIds } })
                .select("name email phone profilePhotoUrl")
                .lean(),
            ProviderModel.find({ userId: { $in: validIds } })
                .select("userId businessName phone contactPerson")
                .lean(),
        ]);

        const providerByUserId = new Map<
            string,
            { businessName?: string; phone?: string }
        >();
        for (const p of providers as any[]) {
            if (p.userId) {
                providerByUserId.set(p.userId.toString(), {
                    businessName: p.businessName || p.contactPerson,
                    phone: p.phone,
                });
            }
        }

        await Promise.all(
            (users as any[]).map(async (u) => {
                const id = u._id.toString();
                const prov = providerByUserId.get(id);
                const avatarUrl = await resolveAvatarUrl(u.profilePhotoUrl);
                result.set(id, {
                    id,
                    name: u.name || "User",
                    email: u.email,
                    phone: u.phone,
                    ...(prov?.phone ? { providerPhone: prov.phone } : {}),
                    avatarUrl,
                    ...(prov?.businessName ? { businessName: prov.businessName } : {}),
                });
            })
        );

        return result;
    }

    async listActiveAdmins(): Promise<TicketUserSummary[]> {
        const admins = await UserModel.find({
            role: UserRole.ADMIN,
            status: UserStatus.ACTIVE,
        })
            .select("name email phone profilePhotoUrl")
            .sort({ name: 1 })
            .lean();

        return Promise.all(
            (admins as any[]).map(async (a) => ({
                id: a._id.toString(),
                name: a.name || "Admin",
                email: a.email,
                phone: a.phone,
                avatarUrl: await resolveAvatarUrl(a.profilePhotoUrl),
            }))
        );
    }

    async isActiveAdmin(userId: string): Promise<boolean> {
        if (!isValidObjectId(userId)) return false;
        const exists = await UserModel.exists({
            _id: new Types.ObjectId(userId),
            role: UserRole.ADMIN,
            status: UserStatus.ACTIVE,
        });
        return Boolean(exists);
    }
}
