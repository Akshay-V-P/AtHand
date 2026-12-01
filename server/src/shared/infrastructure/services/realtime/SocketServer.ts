import { SocketAuthMiddleware } from "./SocketAuthMiddleware";
import { SocketRoomManager } from "./SocketRoomManager";
import { Server, Socket } from "socket.io";
import http from "http"

export type SocketConnectionHook = (socket: Socket) => void;

export class SocketServer{
    private io:Server
    private readonly connectionHooks: SocketConnectionHook[] = [];

    constructor(
        httpServer: http.Server,
        authMiddleware: SocketAuthMiddleware,
        roomManager:SocketRoomManager
    ) {
        this.io = new Server(httpServer, {
            cors: {
                origin: process.env.CLIENT_ORIGIN,
                credentials:true
            }
        })

        this.io.use(authMiddleware.authenticate)

        this.io.on("connection", (socket: Socket) => {
            const user = socket.data.user

            roomManager.joinUserRoom(socket, user.id)

            for (const hook of this.connectionHooks) {
                hook(socket)
            }

            console.log(`Socket connected: ${user.id}`)

            socket.on("disconnect", (reason) => {
                console.log(`Socket disconnected: ${user.id}`, reason)
            })
        })
    }

    onConnection(hook: SocketConnectionHook): void {
        this.connectionHooks.push(hook)
    }

    getIO(): Server{
        return this.io
    }
}