import express from "express"
import cors from "cors"

import { authRoute } from "./modules/auth/container"
import cookieParser from "cookie-parser"
import { errorHandler } from "./shared/middleware/ErrorMiddleware"
import { provAppRoutes } from "./modules/providerApplication/container"
import { adminProvManageRoutes } from "./modules/admin-provider-management/container"
import { categoryAdminRoutes } from "./modules/admin-category-management/container"
import { adminUserMangRoutes } from "./modules/admin-user-management/container"
import { addressRoutes } from "./modules/address/container"
import { imageRoutes } from "./shared/presentation/image.route"
import { providerRoutes } from "./modules/provider/container"
import { categoryRoutes } from "./modules/category/container"
import { providerServiceRoutes } from "./modules/provider-service/container"
import { serviceRequestRoutes } from "./modules/service-request/container"
import { quoteRoutes } from "./modules/quote/container"
import { orderRoutes } from "./modules/order/container"
import logger from "./shared/middleware/RequestLogger"
import { walletRoutes } from "./modules/wallet/container"
import { paymentRoutes } from "./modules/payment/container"
import { notificationRoutes } from "./modules/notification/container"
import { favoriteRoutes } from "./modules/favorite/container"
import { adminDashboardRoutes } from "./modules/admin-dashboard/container"
import { chatRoutes } from "./modules/chat/container"
import { ticketRoutes } from "./modules/ticket/container"
import { aiRoutes } from "./modules/ai/container"

const app = express()

app.use(logger)

app.disable('x-powered-by')

app.use(cors({
    origin: process.env.CLIENT_ORIGIN,
    credentials: true
}))



app.use(cookieParser())
app.use(express.json({
    verify: (req: any, _res, buf) => {
        req.rawBody = buf;
    }
}))
app.use(express.urlencoded({ extended: true }))

app.use('/api/auth', authRoute)
app.use('/api/provider-application', provAppRoutes)
app.use('/api/admin', adminProvManageRoutes)
app.use('/api/admin', categoryAdminRoutes)
app.use('/api/admin', adminUserMangRoutes)
app.use('/api/admin', adminDashboardRoutes)
app.use('/api/address', addressRoutes)
app.use('/api/image', imageRoutes)
app.use('/api/provider', providerRoutes)
app.use('/api/category', categoryRoutes)
app.use('/api/provider-service', providerServiceRoutes)
app.use('/api/service-requests', serviceRequestRoutes)
app.use('/api/quote', quoteRoutes)
app.use('/api/order', orderRoutes)
app.use('/api/wallet', walletRoutes)
app.use('/api/payment', paymentRoutes)
app.use('/api/notifications', notificationRoutes)
app.use('/api/favorites', favoriteRoutes)
app.use('/api/chat', chatRoutes)
app.use('/api/tickets', ticketRoutes)
app.use('/api/ai', aiRoutes)

app.use(errorHandler)


export default app
