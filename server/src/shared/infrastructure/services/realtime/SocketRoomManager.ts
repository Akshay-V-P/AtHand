import { Socket } from "socket.io";

export class SocketRoomManager{
    joinUserRoom(socket: Socket, userId: string): void{
        socket.join(this.getUserRoom(userId))
    }

    getUserRoom(userId: string): string{
        return `user:${userId}`
    }

    leaveUserRoom(socket: Socket, userId: string): void{
        socket.leave(this.getUserRoom(userId))
    }

    getConversationRoom(conversationId: string): string{
        return `conversation:${conversationId}`
    }

    joinConversationRoom(socket: Socket, conversationId: string): void{
        socket.join(this.getConversationRoom(conversationId))
    }

    leaveConversationRoom(socket: Socket, conversationId: string): void{
        socket.leave(this.getConversationRoom(conversationId))
    }
}