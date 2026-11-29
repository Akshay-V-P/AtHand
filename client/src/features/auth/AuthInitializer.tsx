import React, { useEffect, useRef } from 'react'
import { useAppDispatch, useAppSelector } from '../../hooks/storeHook'
import { authService } from './services/authService'
import { setIsLoading } from './store/authSlice'
import { adminloginSuccess, adminSetIsLoading } from '../admin/store/adminSlice'
import { useLocation } from 'react-router-dom'
import { initializeAuthenticatedUser } from './utils/initializeUser'
import { socket } from '@/shared/services/socket/socket'

const AuthInitializer = ({ children }: { children: React.ReactNode }) => {
    const dispatch = useAppDispatch()
    const location = useLocation()
    const user = useAppSelector((state) => state.auth.user);
    const admin = useAppSelector((state) => state.admin.admin);

    // Capture the initial path on mount to prevent re-running on route changes
    const initialPath = useRef(location.pathname)
    const activeSocketContextRef = useRef<"ADMIN" | "USER" | null>(null)
    const isAdminRoute = location.pathname.startsWith("/admin")

    useEffect(() => {
        const targetContext = isAdminRoute
            ? (admin ? "ADMIN" : null)
            : (user ? "USER" : null);

        if (!targetContext) {
            if (socket.connected) {
                socket.disconnect();
            }
            activeSocketContextRef.current = null;
            return;
        }

        if (
            socket.connected &&
            activeSocketContextRef.current &&
            activeSocketContextRef.current !== targetContext
        ) {
            socket.disconnect();
        }

        socket.auth = { context: targetContext };
        activeSocketContextRef.current = targetContext;

        if (!socket.connected) {
            socket.connect();
        }
    }, [user, admin, isAdminRoute]);

    useEffect(() => {
        const initializeAuth = async () => {
            const path = initialPath.current;

            try {
                if (path.startsWith("/admin")) {
                    dispatch(adminSetIsLoading(true))
                    await authService.adminRefresh()
                    const response = await authService.refresh({ context: "ADMIN" })
                    dispatch(adminloginSuccess(response.data.data))
                } else {
                    dispatch(setIsLoading(true))
                    await authService.refreshTokens()
                    const response = await authService.refresh({ context: "USER" })
                    const userData = response.data.data;
                    await initializeAuthenticatedUser(dispatch, userData);
                }
            } catch (error) {
                console.error("Auth initialization failed:", error)
            } finally {
                if (path.startsWith("/admin")) {
                    dispatch(adminSetIsLoading(false))
                } else {
                    dispatch(setIsLoading(false))
                }
            }
        }

        initializeAuth()
    }, [dispatch])

    return (
        <>{children}</>
    )
}

export default AuthInitializer