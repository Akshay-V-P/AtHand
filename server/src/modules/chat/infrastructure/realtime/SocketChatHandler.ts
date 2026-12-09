import { Socket } from "socket.io";
import { SocketRoomManager } from "../../../../shared/infrastructure/services/realtime/SocketRoomManager";
import { VerifyConversationAccessUseCase } from "../../application/usecases/VerifyConversationAccessUseCase";

interface JoinPayload {
    conversationId?: string;
}

interface TypingPayload {
    conversationId?: string;
    isTyping?: boolean;
}

export class SocketChatHandler {
    constructor(
        private readonly verifyConversationAccessUseCase: VerifyConversationAccessUseCase,
        private readonly roomManager: SocketRoomManager
    ) {}

    registerOnSocket = (socket: Socket): void => {
        const userId = socket.data?.user?.id as string | undefined;
        if (!userId) return;

        socket.on(
            "chat:join",
            async (
                payload: JoinPayload,
                ack?: (response: { ok: boolean; error?: string }) => void
            ) => {
                try {
                    const conversationId = payload?.conversationId;
                    if (!conversationId) {
                        ack?.({ ok: false, error: "conversationId is required" });
                        return;
                    }

                    const hasAccess = await this.verifyConversationAccessUseCase.execute({
                        conversationId,
                        userId,
                    });

                    if (!hasAccess) {
                        ack?.({ ok: false, error: "Forbidden" });
                        return;
                    }

                    this.roomManager.joinConversationRoom(socket, conversationId);
                    ack?.({ ok: true });
                } catch (error: any) {
                    ack?.({ ok: false, error: error?.message || "Failed to join chat room" });
                }
            }
        );

        socket.on("chat:leave", (payload: JoinPayload) => {
            if (payload?.conversationId) {
                this.roomManager.leaveConversationRoom(socket, payload.conversationId);
            }
        });

        socket.on("chat:typing", (payload: TypingPayload) => {
            const conversationId = payload?.conversationId;
            if (!conversationId) return;

            const room = this.roomManager.getConversationRoom(conversationId);
            if (!socket.rooms.has(room)) return;

            socket.to(room).emit("chat:typing", {
                conversationId,
                userId,
                isTyping: Boolean(payload.isTyping),
            });
        });
    };
}
