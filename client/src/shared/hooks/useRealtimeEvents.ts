import { useEffect, useRef } from "react";
import { socket } from "@/shared/services/socket/socket";

export interface RealtimeSyncPayload {
    action?: string;
    requestId?: string;
    quoteId?: string;
    orderId?: string;
    status?: string;
}

export function useRealtimeEvents<T = RealtimeSyncPayload>(
    events: string[],
    onEvent: (payload: T, eventName: string) => void,
    onReconnect?: () => void,
    enabled: boolean = true
): void {
    const onEventRef = useRef(onEvent);
    const onReconnectRef = useRef(onReconnect);
    const wasDisconnectedRef = useRef(false);
    const eventsKey = events.join("|");

    useEffect(() => {
        onEventRef.current = onEvent;
    }, [onEvent]);

    useEffect(() => {
        onReconnectRef.current = onReconnect;
    }, [onReconnect]);

    useEffect(() => {
        const eventList = eventsKey ? eventsKey.split("|").filter(Boolean) : [];
        if (!enabled || eventList.length === 0) {
            wasDisconnectedRef.current = false;
            return;
        }

        const listeners = eventList.map((eventName) => {
            const handler = (payload: T) => {
                onEventRef.current(payload, eventName);
            };
            socket.on(eventName, handler);
            return { eventName, handler };
        });

        const handleDisconnect = () => {
            wasDisconnectedRef.current = true;
        };

        const handleConnect = () => {
            if (wasDisconnectedRef.current) {
                wasDisconnectedRef.current = false;
                onReconnectRef.current?.();
            }
        };

        socket.on("disconnect", handleDisconnect);
        socket.on("connect", handleConnect);

        return () => {
            for (const { eventName, handler } of listeners) {
                socket.off(eventName, handler);
            }
            socket.off("disconnect", handleDisconnect);
            socket.off("connect", handleConnect);
        };
    }, [enabled, eventsKey]);
}
