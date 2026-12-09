import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
    AlertCircle,
    ArrowRight,
    Calendar,
    Camera,
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Clock,
    Loader2,
    MapPin,
    Navigation,
    Sparkles,
    Trash2,
} from "lucide-react";
import { api } from "@/services/axios";
import { uploadFileToS3 } from "@/services/imageService";
import PresignedImage from "@/shared/components/PresignedImage";
import LocationPicker from "@/shared/components/location/LocationPicker";
import {
    getUserLocation,
    reverseGeocode,
} from "@/shared/services/locationService";
import { accountServices } from "@/features/customer/account/services/accountServices";
import type { AddressResponseDTO } from "@/features/customer/account/dtos/AddressDTO";
import type {
    ServiceRequestDraftDTO,
    SubmitTroubleshootingServiceRequestPayload,
    TroubleshootingDraftAddress,
    TroubleshootingDraftFormState,
    TroubleshootingServiceMode,
    TroubleshootingSubmissionStatus,
    TroubleshootingUrgency,
} from "../types/troubleshooting.types";

interface CategoryOption {
    id: string;
    name: string;
}

interface InlineServiceRequestDraftCardProps {
    sessionId: string;
    draft: ServiceRequestDraftDTO | null;
    savedFormState: TroubleshootingDraftFormState | null;
    submissionStatus: TroubleshootingSubmissionStatus;
    serviceRequestId: string | null;
    submittedAt: string | null;
    isSavingDraft: boolean;
    isSubmitting: boolean;
    submitError: string | null;
    onSaveDraft: (
        draft: Partial<ServiceRequestDraftDTO>,
        formState?: TroubleshootingDraftFormState | null
    ) => Promise<boolean>;
    onSubmit: (
        payload: SubmitTroubleshootingServiceRequestPayload
    ) => Promise<unknown>;
    onNavigate?: () => void;
}

const DEFAULT_COORDS: [number, number] = [76.2673, 9.9312];

const TIME_SLOTS = [
    "",
    "Morning (9 AM - 12 PM)",
    "Afternoon (12 PM - 4 PM)",
    "Evening (4 PM - 8 PM)",
    "Flexible",
];

function extractAddressesList(raw: unknown): AddressResponseDTO[] {
    if (!raw || typeof raw !== "object") return [];
    const obj = raw as { data?: unknown };
    if (!Array.isArray(obj.data)) return [];
    return obj.data as AddressResponseDTO[];
}

function getAddressId(addr: AddressResponseDTO): string {
    const withMongoId = addr as AddressResponseDTO & { _id?: string };
    return addr.id || withMongoId._id || "";
}

export function InlineServiceRequestDraftCard({
    sessionId,
    draft,
    savedFormState,
    submissionStatus,
    serviceRequestId,
    submittedAt,
    isSavingDraft,
    isSubmitting,
    submitError,
    onSaveDraft,
    onSubmit,
    onNavigate,
}: InlineServiceRequestDraftCardProps) {
    const [categories, setCategories] = useState<CategoryOption[]>([]);
    const [addresses, setAddresses] = useState<AddressResponseDTO[]>([]);
    const [isLoadingMeta, setIsLoadingMeta] = useState(
        submissionStatus !== "SUBMITTED"
    );

    // Editable draft fields
    const [title, setTitle] = useState(draft?.title ?? "");
    const [description, setDescription] = useState(draft?.description ?? "");
    const [categoryId, setCategoryId] = useState(draft?.categoryId ?? "");
    const [productBrand, setProductBrand] = useState(draft?.productBrand ?? "");
    const [productModel, setProductModel] = useState(draft?.productModel ?? "");

    // Remaining service request fields
    const [urgency, setUrgency] = useState<TroubleshootingUrgency>(
        savedFormState?.urgency ?? "NORMAL"
    );
    const [serviceMode, setServiceMode] = useState<TroubleshootingServiceMode>(
        savedFormState?.serviceMode ?? "ONSITE"
    );
    const [preferredDate, setPreferredDate] = useState(
        savedFormState?.preferredDate ?? ""
    );
    const [preferredTimeSlot, setPreferredTimeSlot] = useState(
        savedFormState?.preferredTimeSlot ?? ""
    );

    const [selectedAddressId, setSelectedAddressId] = useState(
        savedFormState?.selectedAddressId ?? "custom"
    );
    const [customAddress, setCustomAddress] =
        useState<TroubleshootingDraftAddress>(
            savedFormState?.address ?? {
                houseName: "",
                area: "",
                city: "",
                state: "",
                pincode: "",
                coordinates: {
                    type: "Point",
                    coordinates: DEFAULT_COORDS,
                },
            }
        );
    const [showMapPicker, setShowMapPicker] = useState(false);
    const [isLocating, setIsLocating] = useState(false);

    // Media keys + local preview map
    const [mediaKeys, setMediaKeys] = useState<string[]>(
        savedFormState?.media ?? []
    );
    const [previewByKey, setPreviewByKey] = useState<Record<string, string>>(
        {}
    );
    const [isUploadingMedia, setIsUploadingMedia] = useState(false);
    const [validationError, setValidationError] = useState<string | null>(null);

    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const hydratedSessionRef = useRef<string | null>(null);
    const canAutoSaveRef = useRef(false);

    // Re-hydrate when switching session or receiving initial draft
    useEffect(() => {
        if (!draft) return;
        if (hydratedSessionRef.current === sessionId) return;

        hydratedSessionRef.current = sessionId;
        canAutoSaveRef.current = false;

        setTitle(draft.title ?? "");
        setDescription(draft.description ?? "");
        setCategoryId(draft.categoryId ?? "");
        setProductBrand(draft.productBrand ?? "");
        setProductModel(draft.productModel ?? "");

        setUrgency(savedFormState?.urgency ?? "NORMAL");
        setServiceMode(savedFormState?.serviceMode ?? "ONSITE");
        setPreferredDate(savedFormState?.preferredDate ?? "");
        setPreferredTimeSlot(savedFormState?.preferredTimeSlot ?? "");
        setSelectedAddressId(savedFormState?.selectedAddressId ?? "custom");
        setCustomAddress(
            savedFormState?.address ?? {
                houseName: "",
                area: "",
                city: "",
                state: "",
                pincode: "",
                coordinates: {
                    type: "Point",
                    coordinates: DEFAULT_COORDS,
                },
            }
        );
        setMediaKeys(savedFormState?.media ?? []);
        setValidationError(null);

        const timer = setTimeout(() => {
            canAutoSaveRef.current = true;
        }, 150);
        return () => clearTimeout(timer);
    }, [draft, savedFormState, sessionId]);

    // Fetch active categories and user addresses
    useEffect(() => {
        if (submissionStatus === "SUBMITTED") {
            return;
        }

        let active = true;

        Promise.allSettled([
            api.get<{ data?: Array<{ id?: string; _id?: string; name: string }> }>(
                "/category/active/dropdown"
            ),
            accountServices.getAddresses(),
        ])
            .then(([catRes, addrRes]) => {
                if (!active) return;

                if (
                    catRes.status === "fulfilled" &&
                    Array.isArray(catRes.value.data?.data)
                ) {
                    const mapped = catRes.value.data.data
                        .map((c) => ({
                            id: c.id || c._id || "",
                            name: c.name,
                        }))
                        .filter((c) => Boolean(c.id));
                    setCategories(mapped);
                }

                if (addrRes.status === "fulfilled") {
                    const list = extractAddressesList(addrRes.value);
                    setAddresses(list);
                    if (
                        list.length > 0 &&
                        !savedFormState?.selectedAddressId &&
                        !savedFormState?.address?.city
                    ) {
                        const primary =
                            list.find((a) => a.isPrimary) ?? list[0];
                        const primaryId = getAddressId(primary);
                        if (primaryId) {
                            setSelectedAddressId(primaryId);
                        }
                    }
                }
            })
            .finally(() => {
                if (active) setIsLoadingMeta(false);
            });

        return () => {
            active = false;
        };
    }, [savedFormState?.address?.city, savedFormState?.selectedAddressId, submissionStatus]);

    const selectedSavedAddress = useMemo(
        () =>
            selectedAddressId !== "custom"
                ? addresses.find((a) => getAddressId(a) === selectedAddressId) ??
                  null
                : null,
        [addresses, selectedAddressId]
    );

    const selectedCategoryName = useMemo(
        () =>
            categories.find((c) => c.id === categoryId)?.name ??
            draft?.categoryName ??
            null,
        [categories, categoryId, draft?.categoryName]
    );

    const buildCurrentAddressPayload = (): TroubleshootingDraftAddress => {
        if (selectedSavedAddress) {
            return {
                houseName: selectedSavedAddress.houseName,
                area: selectedSavedAddress.area,
                city: selectedSavedAddress.city,
                state: selectedSavedAddress.state,
                pincode: selectedSavedAddress.pincode,
                coordinates: selectedSavedAddress.coordinates,
            };
        }
        return customAddress;
    };

    // Debounced persistence of customer edits so reopening preserves everything
    useEffect(() => {
        if (
            !canAutoSaveRef.current ||
            submissionStatus === "SUBMITTED" ||
            submissionStatus === "SUBMITTING" ||
            !draft
        ) {
            return;
        }

        const timer = setTimeout(() => {
            void onSaveDraft(
                {
                    title: title.trim() || draft.title,
                    description: description.trim() || draft.description,
                    categoryId: categoryId || null,
                    categoryName: selectedCategoryName,
                    productBrand,
                    productModel,
                },
                {
                    selectedAddressId,
                    address: customAddress,
                    urgency,
                    serviceMode,
                    preferredDate: preferredDate || undefined,
                    preferredTimeSlot: preferredTimeSlot || undefined,
                    media: mediaKeys,
                }
            );
        }, 650);

        return () => clearTimeout(timer);
    }, [
        categoryId,
        customAddress,
        description,
        draft,
        mediaKeys,
        onSaveDraft,
        preferredDate,
        preferredTimeSlot,
        productBrand,
        productModel,
        selectedAddressId,
        selectedCategoryName,
        serviceMode,
        submissionStatus,
        title,
        urgency,
    ]);

    const handleUseCurrentLocation = async () => {
        try {
            setIsLocating(true);
            const position = await getUserLocation();
            if (!position) {
                toast.error("Unable to access your current location");
                return;
            }
            const lat = position.coords.latitude;
            const lng = position.coords.longitude;
            const geo = await reverseGeocode(lat, lng);

            setSelectedAddressId("custom");
            setCustomAddress({
                houseName: customAddress.houseName || "Current Location",
                area: geo.address.street || geo.address.city || "",
                city: geo.address.city || "",
                state: geo.address.state || "",
                pincode: geo.address.pincode || "",
                coordinates: {
                    type: "Point",
                    coordinates: [lng, lat],
                },
            });
            toast.success("Location updated");
        } catch (err: unknown) {
            const msg =
                err instanceof Error ? err.message : "Failed to fetch location";
            toast.error(msg);
        } finally {
            setIsLocating(false);
        }
    };

    const handleMapSelect = async (lat: number, lng: number) => {
        setSelectedAddressId("custom");
        setCustomAddress((prev) => ({
            ...prev,
            coordinates: {
                type: "Point",
                coordinates: [lng, lat],
            },
        }));
        try {
            const geo = await reverseGeocode(lat, lng);
            setCustomAddress((prev) => ({
                ...prev,
                houseName: prev.houseName || "Pinned Location",
                area: geo.address.street || prev.area || geo.address.city || "",
                city: geo.address.city || prev.city,
                state: geo.address.state || prev.state,
                pincode: geo.address.pincode || prev.pincode,
                coordinates: {
                    type: "Point",
                    coordinates: [lng, lat],
                },
            }));
        } catch {
            // Keep selected map coordinates even if reverse geocode fails
        }
    };

    const handleMediaUpload = async (
        e: React.ChangeEvent<HTMLInputElement>
    ) => {
        const files = Array.from(e.target.files ?? []);
        e.target.value = "";
        if (files.length === 0) return;

        const remaining = Math.max(0, 6 - mediaKeys.length);
        if (remaining === 0) {
            toast.error("Maximum 6 photos allowed");
            return;
        }

        const toUpload = files.slice(0, remaining);
        setIsUploadingMedia(true);

        try {
            for (const file of toUpload) {
                if (!file.type.startsWith("image/")) {
                    toast.error(`${file.name} is not an image file`);
                    continue;
                }
                const localPreview = URL.createObjectURL(file);
                const key = await uploadFileToS3(
                    file,
                    "/auth/profile-upload-url"
                );
                setPreviewByKey((prev) => ({ ...prev, [key]: localPreview }));
                setMediaKeys((prev) => [...prev, key]);
            }
        } catch {
            toast.error("Failed to upload one or more images");
        } finally {
            setIsUploadingMedia(false);
        }
    };

    const handleRemoveMedia = (keyToRemove: string) => {
        const preview = previewByKey[keyToRemove];
        if (preview) {
            URL.revokeObjectURL(preview);
        }
        setMediaKeys((prev) => prev.filter((k) => k !== keyToRemove));
    };

    const handleConfirmSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isSubmitting || isUploadingMedia) return;

        setValidationError(null);

        if (!title.trim() || !description.trim()) {
            setValidationError("Title and description are required.");
            return;
        }
        if (!categoryId) {
            setValidationError("Please select an active service category.");
            return;
        }

        const resolvedAddress = buildCurrentAddressPayload();
        if (
            !resolvedAddress.houseName?.trim() ||
            !resolvedAddress.area?.trim() ||
            !resolvedAddress.city?.trim() ||
            !resolvedAddress.state?.trim() ||
            !resolvedAddress.pincode?.trim()
        ) {
            setValidationError(
                "Please select a saved address or complete all service address fields."
            );
            return;
        }

        try {
            await onSubmit({
                title: title.trim(),
                description: description.trim(),
                categoryId,
                productBrand: productBrand.trim(),
                productModel: productModel.trim(),
                address: {
                    houseName: resolvedAddress.houseName.trim(),
                    area: resolvedAddress.area.trim(),
                    city: resolvedAddress.city.trim(),
                    state: resolvedAddress.state.trim(),
                    pincode: resolvedAddress.pincode.trim(),
                    coordinates: resolvedAddress.coordinates,
                },
                urgency,
                serviceMode,
                preferredDate: preferredDate || undefined,
                preferredTimeSlot: preferredTimeSlot || undefined,
                media: mediaKeys,
                selectedAddressId,
            });
            toast.success("Service request submitted to nearby experts!");
        } catch {
            // Error message is surfaced via submitError banner
        }
    };

    // Submitted Confirmation State (Section 2.E)
    if (submissionStatus === "SUBMITTED" && serviceRequestId) {
        return (
            <div className="ml-0 sm:ml-12 rounded-2xl border border-emerald-200 bg-emerald-50/85 p-5 space-y-4 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                            <CheckCircle2 className="w-5 h-5" />
                        </div>
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                                    Service Request Submitted
                                </span>
                                <span className="text-[11px] font-mono text-emerald-900/80 bg-white/80 px-2 py-0.5 rounded-md border border-emerald-200">
                                    Ref: {serviceRequestId}
                                </span>
                            </div>
                            <h3 className="text-base font-bold text-gray-900 mt-2">
                                {draft?.title || title || "Service Request"}
                            </h3>
                            <p className="text-xs text-gray-600 mt-1">
                                Your request is{" "}
                                <span className="font-semibold text-emerald-800">
                                    OPEN
                                </span>{" "}
                                with no provider pre-assigned. Nearby verified{" "}
                                {selectedCategoryName
                                    ? `${selectedCategoryName} `
                                    : ""}
                                experts are being notified so you can compare
                                quotes.
                            </p>
                            {submittedAt && (
                                <p className="text-[11px] text-gray-500 mt-1">
                                    Submitted{" "}
                                    {new Date(submittedAt).toLocaleString()}
                                </p>
                            )}
                        </div>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-emerald-200/80">
                    <Link
                        to={`/service-requests/${serviceRequestId}`}
                        onClick={() => onNavigate?.()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-semibold transition-colors"
                    >
                        View Service Request
                        <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    <Link
                        to="/service-requests"
                        onClick={() => onNavigate?.()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-emerald-100/60 border border-emerald-300 text-emerald-950 text-xs font-semibold transition-colors"
                    >
                        All My Requests
                    </Link>
                </div>
            </div>
        );
    }

    if (!draft) {
        return null;
    }

    const inputClass =
        "w-full bg-white border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 transition-all";
    const labelClass =
        "block text-[11px] font-semibold text-gray-600 uppercase tracking-wide mb-1.5";

    return (
        <form
            onSubmit={handleConfirmSubmit}
            className="ml-0 sm:ml-12 rounded-3xl border border-blue-200/90 bg-gradient-to-b from-sky-50/70 via-white to-white p-4 sm:p-6 space-y-5 shadow-sm"
        >
            {/* Draft Header */}
            <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-gray-100">
                <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold">
                            <Sparkles className="w-3 h-3" />
                            AI-Generated Draft · Awaiting Your Confirmation
                        </span>
                        {isSavingDraft && (
                            <span className="text-[11px] text-gray-400 inline-flex items-center gap-1">
                                <Loader2 className="w-3 h-3 animate-spin" />
                                Saving draft...
                            </span>
                        )}
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-gray-900">
                        Review & confirm your service request
                    </h3>
                    <p className="text-xs text-gray-500">
                        Edit the AI-prepared details below and add your address
                        before notifying nearby verified technicians.
                    </p>
                </div>
            </div>

            {/* Core Draft Fields */}
            <div className="space-y-4">
                <div>
                    <label className={labelClass}>Request Title *</label>
                    <input
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="Concise summary of the issue"
                        maxLength={200}
                        className={inputClass}
                        required
                    />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                        <label className={labelClass}>Category *</label>
                        <select
                            value={categoryId}
                            onChange={(e) => setCategoryId(e.target.value)}
                            disabled={isLoadingMeta}
                            className={`${inputClass} cursor-pointer`}
                            required
                        >
                            <option value="">Select active category</option>
                            {categories.map((cat) => (
                                <option key={cat.id} value={cat.id}>
                                    {cat.name}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className={labelClass}>Brand</label>
                        <input
                            type="text"
                            value={productBrand}
                            onChange={(e) => setProductBrand(e.target.value)}
                            placeholder="e.g. LG, Samsung"
                            maxLength={120}
                            className={inputClass}
                        />
                    </div>
                    <div>
                        <label className={labelClass}>Model</label>
                        <input
                            type="text"
                            value={productModel}
                            onChange={(e) => setProductModel(e.target.value)}
                            placeholder="e.g. GL-T372, EcoBubble"
                            maxLength={120}
                            className={inputClass}
                        />
                    </div>
                </div>

                <div>
                    <label className={labelClass}>Problem Description *</label>
                    <textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        rows={3}
                        maxLength={4000}
                        placeholder="Symptoms and troubleshooting checks already performed"
                        className={`${inputClass} resize-y leading-relaxed`}
                        required
                    />
                </div>
            </div>

            {/* Service Address Section */}
            <div className="rounded-2xl border border-gray-200/80 bg-slate-50/70 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-800">
                        <MapPin className="w-3.5 h-3.5 text-blue-600" />
                        Service Address *
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => void handleUseCurrentLocation()}
                            disabled={isLocating}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-gray-100 border border-gray-200 text-[11px] font-semibold text-gray-700 transition-colors cursor-pointer disabled:opacity-50"
                        >
                            {isLocating ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                                <Navigation className="w-3 h-3 text-blue-600" />
                            )}
                            Use current location
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowMapPicker((prev) => !prev)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-gray-100 border border-gray-200 text-[11px] font-semibold text-gray-700 transition-colors cursor-pointer"
                        >
                            {showMapPicker ? (
                                <>
                                    Hide map <ChevronUp className="w-3 h-3" />
                                </>
                            ) : (
                                <>
                                    Pick on map{" "}
                                    <ChevronDown className="w-3 h-3" />
                                </>
                            )}
                        </button>
                    </div>
                </div>

                {addresses.length > 0 && (
                    <select
                        value={selectedAddressId}
                        onChange={(e) => setSelectedAddressId(e.target.value)}
                        className={`${inputClass} cursor-pointer`}
                    >
                        {addresses.map((addr) => {
                            const id = getAddressId(addr);
                            return (
                                <option key={id} value={id}>
                                    {addr.label ? `${addr.label} — ` : ""}
                                    {addr.houseName}, {addr.area}, {addr.city} (
                                    {addr.pincode})
                                </option>
                            );
                        })}
                        <option value="custom">
                            Enter custom / mapped address
                        </option>
                    </select>
                )}

                {selectedSavedAddress ? (
                    <div className="rounded-xl bg-white border border-gray-200/80 px-3.5 py-2.5 text-xs text-gray-700">
                        <p className="font-semibold text-gray-900">
                            {selectedSavedAddress.label || "Saved Address"}
                        </p>
                        <p className="text-gray-600 mt-0.5">
                            {selectedSavedAddress.houseName},{" "}
                            {selectedSavedAddress.area},{" "}
                            {selectedSavedAddress.city},{" "}
                            {selectedSavedAddress.state} -{" "}
                            {selectedSavedAddress.pincode}
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                            type="text"
                            value={customAddress.houseName}
                            onChange={(e) =>
                                setCustomAddress((prev) => ({
                                    ...prev,
                                    houseName: e.target.value,
                                }))
                            }
                            placeholder="House / Flat / Building *"
                            className={inputClass}
                        />
                        <input
                            type="text"
                            value={customAddress.area}
                            onChange={(e) =>
                                setCustomAddress((prev) => ({
                                    ...prev,
                                    area: e.target.value,
                                }))
                            }
                            placeholder="Street / Area *"
                            className={inputClass}
                        />
                        <input
                            type="text"
                            value={customAddress.city}
                            onChange={(e) =>
                                setCustomAddress((prev) => ({
                                    ...prev,
                                    city: e.target.value,
                                }))
                            }
                            placeholder="City *"
                            className={inputClass}
                        />
                        <div className="grid grid-cols-2 gap-2">
                            <input
                                type="text"
                                value={customAddress.state}
                                onChange={(e) =>
                                    setCustomAddress((prev) => ({
                                        ...prev,
                                        state: e.target.value,
                                    }))
                                }
                                placeholder="State *"
                                className={inputClass}
                            />
                            <input
                                type="text"
                                value={customAddress.pincode}
                                onChange={(e) =>
                                    setCustomAddress((prev) => ({
                                        ...prev,
                                        pincode: e.target.value,
                                    }))
                                }
                                placeholder="Pincode *"
                                className={inputClass}
                            />
                        </div>
                    </div>
                )}

                {showMapPicker && (
                    <div className="h-44 rounded-xl overflow-hidden border border-gray-200 bg-gray-100">
                        <LocationPicker
                            onLocationSelect={handleMapSelect}
                            positionDetails={{
                                latitude:
                                    customAddress.coordinates.coordinates[1],
                                longitude:
                                    customAddress.coordinates.coordinates[0],
                            }}
                            className="h-full w-full"
                        />
                    </div>
                )}
            </div>

            {/* Urgency, Mode, Schedule */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                    <label className={labelClass}>Urgency</label>
                    <select
                        value={urgency}
                        onChange={(e) =>
                            setUrgency(e.target.value as TroubleshootingUrgency)
                        }
                        className={`${inputClass} cursor-pointer`}
                    >
                        <option value="LOW">Low (Flexible)</option>
                        <option value="NORMAL">Normal</option>
                        <option value="HIGH">High</option>
                        <option value="EMERGENCY">Emergency</option>
                    </select>
                </div>

                <div>
                    <label className={labelClass}>Service Mode</label>
                    <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl border border-gray-200/70">
                        {(
                            [
                                { value: "ONSITE", label: "Onsite" },
                                { value: "WORKSHOP", label: "Drop-off" },
                                {
                                    value: "COLLECTION_AND_RETURN",
                                    label: "Pick & Drop",
                                },
                            ] as const
                        ).map((mode) => (
                            <button
                                key={mode.value}
                                type="button"
                                onClick={() => setServiceMode(mode.value)}
                                className={`py-2 px-2 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                                    serviceMode === mode.value
                                        ? "bg-gray-900 text-white shadow-2xs"
                                        : "text-gray-600 hover:text-gray-900"
                                }`}
                            >
                                {mode.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div>
                    <label className={labelClass}>
                        <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            Preferred Date (Optional)
                        </span>
                    </label>
                    <input
                        type="date"
                        value={preferredDate}
                        onChange={(e) => setPreferredDate(e.target.value)}
                        className={inputClass}
                    />
                </div>

                <div>
                    <label className={labelClass}>
                        <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            Preferred Time Slot (Optional)
                        </span>
                    </label>
                    <select
                        value={preferredTimeSlot}
                        onChange={(e) => setPreferredTimeSlot(e.target.value)}
                        className={`${inputClass} cursor-pointer`}
                    >
                        <option value="">Anytime</option>
                        {TIME_SLOTS.filter(Boolean).map((slot) => (
                            <option key={slot} value={slot}>
                                {slot}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Optional Media */}
            <div className="space-y-2">
                <div className="flex items-center justify-between">
                    <span className={labelClass}>Photos (Optional)</span>
                    <span className="text-[11px] text-gray-400">
                        {mediaKeys.length}/6 uploaded
                    </span>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleMediaUpload}
                        className="hidden"
                    />
                    <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploadingMedia || mediaKeys.length >= 6}
                        className="w-16 h-16 rounded-xl border-2 border-dashed border-gray-300 hover:border-gray-400 bg-white flex flex-col items-center justify-center gap-1 text-gray-500 hover:text-gray-800 transition-colors cursor-pointer disabled:opacity-50"
                    >
                        {isUploadingMedia ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                            <Camera className="w-4 h-4" />
                        )}
                        <span className="text-[10px] font-medium">Add</span>
                    </button>

                    {mediaKeys.map((key) => (
                        <div
                            key={key}
                            className="relative w-16 h-16 rounded-xl overflow-hidden border border-gray-200 bg-gray-100 group"
                        >
                            {previewByKey[key] ? (
                                <img
                                    src={previewByKey[key]}
                                    alt="Service request attachment"
                                    className="w-full h-full object-cover"
                                />
                            ) : (
                                <PresignedImage
                                    src={key}
                                    alt="Service request attachment"
                                    className="w-full h-full object-cover"
                                />
                            )}
                            <button
                                type="button"
                                onClick={() => handleRemoveMedia(key)}
                                aria-label="Remove photo"
                                className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center opacity-90 hover:bg-black cursor-pointer"
                            >
                                <Trash2 className="w-3 h-3" />
                            </button>
                        </div>
                    ))}
                </div>
            </div>

            {(validationError || submitError) && (
                <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 flex items-start gap-2 text-xs text-red-900"
                >
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <span>{validationError || submitError}</span>
                </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-100">
                <p className="text-[11px] text-gray-500">
                    Open request · Nearby providers can review and send quotes.
                </p>
                <button
                    type="submit"
                    disabled={isSubmitting || isUploadingMedia}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gray-900 hover:bg-black text-white text-xs sm:text-sm font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    {isSubmitting ? (
                        <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Submitting Request...
                        </>
                    ) : (
                        <>
                            Confirm & Submit Request
                            <ArrowRight className="w-4 h-4" />
                        </>
                    )}
                </button>
            </div>
        </form>
    );
}
