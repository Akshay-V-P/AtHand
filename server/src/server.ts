import './config/env'
import app from "./app"
import { connectDB } from "./config/database"
import { connectRedis } from "./config/redis"
import { createServer } from 'http'
import { createRealtimeInfrastructure } from './shared/infrastructure/services/realtime'
import { RealtimeSyncListener } from './shared/infrastructure/services/realtime/RealtimeSyncListener'
import { eventBus } from './shared/events'
import { initalizeNotificationModule } from './modules/notification/container'
import { initializeChatModule } from './modules/chat/container'
import { initializeTicketModule } from './modules/ticket/container'
import UserModel from './modules/auth/infrastructure/database/models/UserModel'

const PORT = process.env.PORT || 5000

async function startServer() {
    try {

        await connectDB()
        await UserModel.init();
        await connectRedis()

        const httpServer = createServer(app)

        const realtime = createRealtimeInfrastructure(httpServer)

        initalizeNotificationModule(realtime.gateway)
        initializeChatModule(realtime.gateway, realtime.roomManager, realtime.socketServer)
        initializeTicketModule(realtime.gateway)
        new RealtimeSyncListener(eventBus, realtime.gateway).register()

        httpServer.listen(PORT, ()=> console.log("Server listening to port: ", PORT))
    } catch (error) {
        console.error(error)
        process.exit(1)
    }
}

startServer()