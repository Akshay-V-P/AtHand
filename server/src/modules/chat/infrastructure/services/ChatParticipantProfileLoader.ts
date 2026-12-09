import { isValidObjectId, Types } from "mongoose";
import { createDisplayUrl } from "../../../../shared/infrastructure/services/s3.service";
import UserModel from "../../../auth/infrastructure/database/models/UserModel";
import ProviderModel from "../../../provider/infrastructure/database/models/ProviderModel";
import { IConversationParticipant } from "../../domain/entities/Conversation";
import { ChatParticipantRole } from "../../domain/enums/ChatParticipantRole";

export interface EnrichedParticipantProfile {
    userId: string;
    role: ChatParticipantRole;
    name: string;
    avatarUrl: string | null;
    joinedAt: string;
    lastReadAt?: string;
}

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

export class ChatParticipantProfileLoader {
    async loadProfiles(
        participants: IConversationParticipant[]
    ): Promise<EnrichedParticipantProfile[]> {
        const validIds = Array.from(
            new Set(participants.map((p) => p.userId).filter((id) => isValidObjectId(id)))
        ).map((id) => new Types.ObjectId(id));

        const [users, providers] = await Promise.all([
            validIds.length > 0
                ? UserModel.find({ _id: { $in: validIds } })
                      .select("name profilePhotoUrl")
                      .lean()
                : [],
            validIds.length > 0
                ? ProviderModel.find({ userId: { $in: validIds } })
                      .select("userId businessName contactPerson")
                      .lean()
                : [],
        ]);

        const userMap = new Map<string, { name?: string; profilePhotoUrl?: string }>();
        for (const u of users as any[]) {
            userMap.set(u._id.toString(), u);
        }

        const providerMap = new Map<string, { businessName?: string; contactPerson?: string }>();
        for (const p of providers as any[]) {
            if (p.userId) {
                providerMap.set(p.userId.toString(), p);
            }
        }

        return Promise.all(
            participants.map(async (participant) => {
                const user = userMap.get(participant.userId);
                const provider = providerMap.get(participant.userId);
                const avatarUrl = await resolveAvatarUrl(user?.profilePhotoUrl);

                let displayName = user?.name || "User";
                if (participant.role === ChatParticipantRole.PROVIDER) {
                    displayName =
                        provider?.businessName ||
                        provider?.contactPerson ||
                        user?.name ||
                        "Technician";
                } else if (participant.role === ChatParticipantRole.ADMIN) {
                    displayName = user?.name || "Admin Support";
                }

                return {
                    userId: participant.userId,
                    role: participant.role,
                    name: displayName,
                    avatarUrl,
                    joinedAt: participant.joinedAt.toISOString(),
                    ...(participant.lastReadAt
                        ? { lastReadAt: participant.lastReadAt.toISOString() }
                        : {}),
                };
            })
        );
    }
}
