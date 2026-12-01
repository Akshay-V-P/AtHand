import { useEffect } from "react";
import type { ChatContextType } from "../types/chat.types";
import { ChatPanel } from "./ChatPanel";

export interface ChatDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    contextType: ChatContextType;
    contextId: string;
    title?: string;
    subtitle?: string;
}

export function ChatDrawer({
    isOpen,
    onClose,
    contextType,
    contextId,
    title,
    subtitle,
}: ChatDrawerProps) {
    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                onClose();
            }
        };
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-100 flex justify-end">
            <div
                className="fixed inset-0 bg-gray-900/40 backdrop-blur-[2px] transition-opacity cursor-pointer"
                onClick={onClose}
                aria-hidden="true"
            />

            <aside
                role="dialog"
                aria-label={title || "Order Chat"}
                className="relative w-full sm:max-w-md md:max-w-lg h-full bg-white shadow-2xl border-l border-gray-200 flex flex-col z-10"
            >
                <ChatPanel
                    contextType={contextType}
                    contextId={contextId}
                    title={title}
                    subtitle={subtitle}
                    isActive={isOpen}
                    onClose={onClose}
                    className="h-full"
                />
            </aside>
        </div>
    );
}
