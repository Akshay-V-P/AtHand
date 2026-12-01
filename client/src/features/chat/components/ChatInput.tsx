import { useEffect, useRef, useState } from "react";
import { ImagePlus, Lock, Send, X } from "lucide-react";
import toast from "react-hot-toast";

interface ChatInputProps {
    isWritable: boolean;
    isSending: boolean;
    disabledReason?: string;
    onSend: (payload: { content: string; files: File[] }) => Promise<void> | void;
    onTypingChange?: (isTyping: boolean) => void;
}

const MAX_ATTACHMENTS = 5;
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

export function ChatInput({
    isWritable,
    isSending,
    disabledReason,
    onSend,
    onTypingChange,
}: ChatInputProps) {
    const [text, setText] = useState("");
    const [selectedFiles, setSelectedFiles] = useState<
        Array<{ file: File; previewUrl: string }>
    >([]);
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const typingStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
        null
    );
    const selectedFilesRef = useRef(selectedFiles);

    useEffect(() => {
        selectedFilesRef.current = selectedFiles;
    }, [selectedFiles]);

    useEffect(() => {
        return () => {
            if (typingStopTimerRef.current) {
                clearTimeout(typingStopTimerRef.current);
            }
            selectedFilesRef.current.forEach((item) =>
                URL.revokeObjectURL(item.previewUrl)
            );
        };
    }, []);

    if (!isWritable) {
        return (
            <div className="px-4 py-3 bg-gray-50 border-t border-gray-200 flex items-center justify-center gap-2 text-xs text-gray-500 shrink-0">
                <Lock size={14} className="text-gray-400" />
                <span>
                    {disabledReason ||
                        "This conversation is closed and no longer accepts new messages."}
                </span>
            </div>
        );
    }

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        e.target.value = "";
        if (files.length === 0) return;

        const remainingSlots = MAX_ATTACHMENTS - selectedFiles.length;
        if (remainingSlots <= 0) {
            toast.error(`Maximum ${MAX_ATTACHMENTS} images per message`);
            return;
        }

        const accepted: Array<{ file: File; previewUrl: string }> = [];
        for (const file of files.slice(0, remainingSlots)) {
            if (!file.type.startsWith("image/")) {
                toast.error(`${file.name} is not an image file`);
                continue;
            }
            if (file.size > MAX_FILE_SIZE_BYTES) {
                toast.error(`${file.name} exceeds 5 MB limit`);
                continue;
            }
            accepted.push({
                file,
                previewUrl: URL.createObjectURL(file),
            });
        }

        if (accepted.length > 0) {
            setSelectedFiles((prev) => [...prev, ...accepted]);
        }
    };

    const removeSelectedFile = (index: number) => {
        setSelectedFiles((prev) => {
            const target = prev[index];
            if (target) URL.revokeObjectURL(target.previewUrl);
            return prev.filter((_, i) => i !== index);
        });
    };

    const handleTextChange = (value: string) => {
        setText(value);
        if (!onTypingChange) return;

        if (value.trim().length > 0) {
            onTypingChange(true);
            if (typingStopTimerRef.current) {
                clearTimeout(typingStopTimerRef.current);
            }
            typingStopTimerRef.current = setTimeout(() => {
                onTypingChange(false);
            }, 2200);
        } else {
            onTypingChange(false);
        }
    };

    const handleSubmit = async (e?: React.FormEvent) => {
        e?.preventDefault();
        const trimmed = text.trim();
        if (!trimmed && selectedFiles.length === 0) return;
        if (isSending) return;

        const filesToSend = selectedFiles.map((item) => item.file);
        const previewsToRevoke = selectedFiles.map((item) => item.previewUrl);

        setText("");
        setSelectedFiles([]);
        if (typingStopTimerRef.current) {
            clearTimeout(typingStopTimerRef.current);
        }
        onTypingChange?.(false);

        await onSend({ content: trimmed, files: filesToSend });
        previewsToRevoke.forEach((url) => URL.revokeObjectURL(url));
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            void handleSubmit();
        }
    };

    const canSend =
        (text.trim().length > 0 || selectedFiles.length > 0) && !isSending;

    return (
        <form
            onSubmit={handleSubmit}
            className="p-3 sm:p-3.5 bg-white border-t border-gray-200/80 space-y-2.5 shrink-0"
        >
            {selectedFiles.length > 0 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {selectedFiles.map((item, idx) => (
                        <div
                            key={item.previewUrl}
                            className="relative w-14 h-14 rounded-xl overflow-hidden border border-gray-200 shrink-0 group"
                        >
                            <img
                                src={item.previewUrl}
                                alt={item.file.name}
                                className="w-full h-full object-cover"
                            />
                            <button
                                type="button"
                                onClick={() => removeSelectedFile(idx)}
                                aria-label="Remove attachment"
                                className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer hover:bg-black"
                            >
                                <X size={11} />
                            </button>
                        </div>
                    ))}
                </div>
            )}

            <div className="flex items-end gap-2">
                <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    multiple
                    onChange={handleFileSelect}
                    className="hidden"
                />

                <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isSending || selectedFiles.length >= MAX_ATTACHMENTS}
                    title="Attach image"
                    aria-label="Attach image"
                    className="p-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 hover:text-gray-900 transition-colors cursor-pointer disabled:opacity-40 shrink-0"
                >
                    <ImagePlus size={18} />
                </button>

                <textarea
                    value={text}
                    onChange={(e) => handleTextChange(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Type a message..."
                    rows={1}
                    maxLength={4000}
                    className="flex-1 resize-none max-h-28 bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:bg-white focus:ring-2 focus:ring-blue-100 focus:border-blue-300 transition-all"
                />

                <button
                    type="submit"
                    disabled={!canSend}
                    aria-label="Send message"
                    className="p-2.5 rounded-xl bg-gray-900 hover:bg-black text-white transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0 shadow-2xs"
                >
                    <Send size={18} />
                </button>
            </div>
        </form>
    );
}
