import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
    Briefcase,
    Clock,
    DollarSign,
    Edit2,
    Locate,
    Mail,
    MapPin,
    Phone,
    RefreshCw,
    Save,
    ShieldCheck,
    Star,
    User,
    X,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/hooks/storeHook";
import { apiService } from "@/features/provider/applyAsProvider/services/apiService";
import { setProvider } from "@/features/provider/store/providerSlice";
import { InputField } from "@/shared/components/InputField";
import LocationPicker from "@/shared/components/location/LocationPicker";
import { getUserLocation, reverseGeocode } from "@/shared/services/locationService";

const WEEK_DAYS = [
    { code: "M", short: "Mon" },
    { code: "T", short: "Tue" },
    { code: "W", short: "Wed" },
    { code: "T2", short: "Thu" },
    { code: "F", short: "Fri" },
    { code: "S", short: "Sat" },
    { code: "S2", short: "Sun" },
];

const DEFAULT_DAYS = ["M", "T", "W", "T2", "F", "S"];

interface AccountFormState {
    businessName: string;
    contactPerson: string;
    phone: string;
    email: string;
    experience: string;
    serviceRadius: string;
    avgResponseTime: string;
    about: string;
    offersOnsite: boolean;
    travelFee: string;
    defaultDiagnosticFee: string;
    street: string;
    city: string;
    district: string;
    state: string;
    pincode: string;
    days: string[];
    startTime: string;
    endTime: string;
    latitude: number | null;
    longitude: number | null;
}

const buildFormState = (provider: {
    businessName?: string | null;
    contactPerson?: string | null;
    phone?: string | null;
    email?: string | null;
    experience?: number | null;
    serviceRadius?: number | null;
    avgResponseTime?: string | null;
    about?: string | null;
    offersOnsite?: boolean;
    travelFee?: number;
    defaultDiagnosticFee?: number;
    location?: {
        address?: {
            street?: string;
            city?: string;
            district?: string;
            state?: string;
            pincode?: string;
        };
        coordinates?: {
            coordinates?: [number, number];
        };
    } | null;
    availability?: {
        days?: string[];
        startTime?: string;
        endTime?: string;
    } | null;
}): AccountFormState => {
    const coords = provider.location?.coordinates?.coordinates;
    return {
        businessName: provider.businessName ?? "",
        contactPerson: provider.contactPerson ?? "",
        phone: provider.phone ?? "",
        email: provider.email ?? "",
        experience: provider.experience !== null && provider.experience !== undefined ? String(provider.experience) : "0",
        serviceRadius: provider.serviceRadius !== null && provider.serviceRadius !== undefined ? String(provider.serviceRadius) : "5",
        avgResponseTime: provider.avgResponseTime ?? "15 Min",
        about: provider.about ?? "",
        offersOnsite: Boolean(provider.offersOnsite),
        travelFee: provider.travelFee !== undefined && provider.travelFee !== null ? String(provider.travelFee) : "0",
        defaultDiagnosticFee: provider.defaultDiagnosticFee !== undefined && provider.defaultDiagnosticFee !== null ? String(provider.defaultDiagnosticFee) : "0",
        street: provider.location?.address?.street ?? "",
        city: provider.location?.address?.city ?? "",
        district: provider.location?.address?.district ?? "",
        state: provider.location?.address?.state ?? "",
        pincode: provider.location?.address?.pincode ?? "",
        days: provider.availability?.days?.length ? provider.availability.days : DEFAULT_DAYS,
        startTime: provider.availability?.startTime ?? "9:00 am",
        endTime: provider.availability?.endTime ?? "6:00 pm",
        longitude: Array.isArray(coords) && coords.length === 2 ? coords[0] : null,
        latitude: Array.isArray(coords) && coords.length === 2 ? coords[1] : null,
    };
};

const statusBadgeStyles: Record<string, string> = {
    ACTIVE: "bg-emerald-100 text-emerald-800 border-emerald-200",
    APPROVED: "bg-emerald-100 text-emerald-800 border-emerald-200",
    PENDING: "bg-amber-100 text-amber-800 border-amber-200",
    DRAFT: "bg-gray-100 text-gray-700 border-gray-200",
    BLOCKED: "bg-rose-100 text-rose-800 border-rose-200",
};

export default function ProviderAccountPage() {
    const dispatch = useAppDispatch();
    const user = useAppSelector((state) => state.auth.user);
    const provider = useAppSelector((state) => state.provider);
    const lookupId = provider.id || user?.id;

    const [isLoading, setIsLoading] = useState(Boolean(lookupId));
    const [isEditing, setIsEditing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isLocating, setIsLocating] = useState(false);
    const [form, setForm] = useState<AccountFormState>(() => buildFormState(provider));
    const [categoryBounds, setCategoryBounds] = useState<{
        minTravelFee: number;
        maxTravelFee: number;
        minDiagnosticFee: number;
        maxDiagnosticFee: number;
    }>({
        minTravelFee: 0,
        maxTravelFee: 5000,
        minDiagnosticFee: 0,
        maxDiagnosticFee: 5000,
    });

    useEffect(() => {
        if (!lookupId) return;

        let cancelled = false;
        Promise.all([apiService.getProvider(lookupId), apiService.getCategories().catch(() => null)])
            .then(([response, catRes]) => {
                if (cancelled) return;
                const data = response.data?.data;
                if (data) {
                    dispatch(setProvider(data));
                    setForm(buildFormState(data));

                    const cats = catRes?.data?.data || catRes?.data || [];
                    const provCatId =
                        typeof data.serviceCategory === "object"
                            ? data.serviceCategory?._id || data.serviceCategory?.id
                            : data.serviceCategory;
                    if (Array.isArray(cats) && provCatId) {
                        const matched = cats.find((c: any) => (c.id || c._id) === provCatId);
                        if (matched) {
                            setCategoryBounds({
                                minTravelFee: matched.minTravelFee ?? 0,
                                maxTravelFee: matched.maxTravelFee ?? 5000,
                                minDiagnosticFee: matched.minDiagnosticFee ?? 0,
                                maxDiagnosticFee: matched.maxDiagnosticFee ?? 5000,
                            });
                        }
                    }
                }
            })
            .catch((error: unknown) => {
                if (cancelled) return;
                const errMsg =
                    (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
                    "Failed to load provider account details";
                toast.error(errMsg);
            })
            .finally(() => {
                if (!cancelled) {
                    setIsLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [lookupId, dispatch]);

    const handleFieldChange = (field: keyof AccountFormState, value: string) => {
        setForm((prev) => ({ ...prev, [field]: value }));
    };

    const handleToggleDay = (code: string) => {
        if (!isEditing) return;
        setForm((prev) => {
            const exists = prev.days.includes(code);
            if (exists && prev.days.length === 1) {
                toast.error("Select at least one working day");
                return prev;
            }
            const nextDays = exists
                ? prev.days.filter((d) => d !== code)
                : WEEK_DAYS.map((w) => w.code).filter((c) => c === code || prev.days.includes(c));
            return { ...prev, days: nextDays };
        });
    };

    const handleUseCurrentLocation = async () => {
        try {
            setIsLocating(true);
            const position = await getUserLocation();
            if (!position) {
                throw new Error("Unable to detect current location");
            }
            const lat = position.coords.latitude;
            const lng = position.coords.longitude;
            const resolved = await reverseGeocode(lat, lng);

            setForm((prev) => ({
                ...prev,
                latitude: lat,
                longitude: lng,
                street: resolved.address.street || prev.street,
                city: resolved.address.city || prev.city,
                district: resolved.address.district || prev.district,
                state: resolved.address.state || prev.state,
                pincode: resolved.address.pincode || prev.pincode,
            }));
            toast.success("Location updated from GPS");
        } catch (error: unknown) {
            const msg = error instanceof Error ? error.message : "Failed to fetch current location";
            toast.error(msg);
        } finally {
            setIsLocating(false);
        }
    };

    const handleCancelEdit = () => {
        setForm(buildFormState(provider));
        setIsEditing(false);
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!provider.id) {
            toast.error("Provider profile not found");
            return;
        }

        if (!form.businessName.trim() || !form.contactPerson.trim()) {
            toast.error("Business name and contact person are required");
            return;
        }
        if (!form.phone.trim() || form.phone.trim().length < 10) {
            toast.error("Please enter a valid phone number");
            return;
        }
        if (!form.email.trim() || !/^\S+@\S+\.\S+$/.test(form.email.trim())) {
            toast.error("Please enter a valid email address");
            return;
        }

        const parsedRadius = Number(form.serviceRadius);
        if (Number.isNaN(parsedRadius) || parsedRadius < 1 || parsedRadius > 30) {
            toast.error("Service radius must be between 1 and 30 km");
            return;
        }

        const parsedTravelFee = form.offersOnsite ? Number(form.travelFee) : 0;
        if (form.offersOnsite) {
            if (Number.isNaN(parsedTravelFee) || !Number.isFinite(parsedTravelFee) || parsedTravelFee <= 0) {
                toast.error("Please enter a valid onsite travel fee greater than ₹0");
                return;
            }
            if (
                parsedTravelFee < categoryBounds.minTravelFee ||
                parsedTravelFee > categoryBounds.maxTravelFee
            ) {
                toast.error(
                    `Onsite travel fee must be between ₹${categoryBounds.minTravelFee} and ₹${categoryBounds.maxTravelFee}`
                );
                return;
            }
        }

        const parsedDiagnosticFee = Number(form.defaultDiagnosticFee || 0);
        if (Number.isNaN(parsedDiagnosticFee) || !Number.isFinite(parsedDiagnosticFee) || parsedDiagnosticFee < 0) {
            toast.error("Default diagnostic fee must be a valid non-negative amount");
            return;
        }
        if (
            parsedDiagnosticFee < categoryBounds.minDiagnosticFee ||
            parsedDiagnosticFee > categoryBounds.maxDiagnosticFee
        ) {
            toast.error(
                `Default diagnostic fee must be between ₹${categoryBounds.minDiagnosticFee} and ₹${categoryBounds.maxDiagnosticFee}`
            );
            return;
        }

        const parsedExperience = Math.max(0, Number(form.experience) || 0);

        if (
            !form.street.trim() ||
            !form.city.trim() ||
            !form.district.trim() ||
            !form.state.trim() ||
            !form.pincode.trim()
        ) {
            toast.error("Please fill in all address fields");
            return;
        }

        if (form.latitude === null || form.longitude === null) {
            toast.error("Please select your service location on the map");
            return;
        }

        try {
            setIsSaving(true);
            const response = await apiService.updateProvider(provider.id, {
                businessName: form.businessName.trim(),
                contactPerson: form.contactPerson.trim(),
                phone: form.phone.trim(),
                email: form.email.trim(),
                experience: parsedExperience,
                serviceRadius: parsedRadius,
                avgResponseTime: form.avgResponseTime.trim() || "15 Min",
                about: form.about.trim(),
                offersOnsite: form.offersOnsite,
                travelFee: parsedTravelFee,
                defaultDiagnosticFee: parsedDiagnosticFee,
                availability: {
                    days: form.days,
                    startTime: form.startTime.trim() || "9:00 am",
                    endTime: form.endTime.trim() || "6:00 pm",
                },
                location: {
                    address: {
                        street: form.street.trim(),
                        city: form.city.trim(),
                        district: form.district.trim(),
                        state: form.state.trim(),
                        pincode: form.pincode.trim(),
                    },
                    coordinates: {
                        type: "Point",
                        coordinates: [form.longitude, form.latitude],
                    },
                },
            });

            const updated = response.data?.data;
            if (updated) {
                dispatch(setProvider(updated));
                setForm(buildFormState(updated));
            }
            setIsEditing(false);
            toast.success("Provider account updated successfully");
        } catch (error: unknown) {
            const errMsg =
                (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
                "Failed to update provider account";
            toast.error(errMsg);
        } finally {
            setIsSaving(false);
        }
    };

    if (isLoading && !provider.id) {
        return (
            <div className="max-w-5xl mx-auto p-8 flex flex-col items-center justify-center min-h-[420px] text-gray-500">
                <RefreshCw className="w-8 h-8 animate-spin text-indigo-600 mb-3" />
                <p className="text-sm font-medium">Loading provider account...</p>
            </div>
        );
    }

    if (!provider.id) {
        return (
            <div className="max-w-3xl mx-auto p-8">
                <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center space-y-4">
                    <Briefcase className="w-10 h-10 text-gray-400 mx-auto" />
                    <h2 className="text-lg font-bold text-gray-900">No Provider Profile Found</h2>
                    <p className="text-sm text-gray-500">
                        Complete your provider onboarding application to manage your provider account.
                    </p>
                    <Link
                        to="/apply-provider/business"
                        className="inline-flex items-center justify-center px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl transition-colors"
                    >
                        Apply as Provider
                    </Link>
                </div>
            </div>
        );
    }

    const statusKey = String(provider.status || "PENDING").toUpperCase();

    return (
        <div className="max-w-5xl mx-auto p-6 sm:p-8 space-y-6">
            {/* Page Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight flex items-center gap-2.5">
                        <User className="text-indigo-600" size={24} />
                        Provider Account
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                        View and update your business details, service coverage, and working schedule.
                    </p>
                </div>

                {!isEditing ? (
                    <button
                        type="button"
                        onClick={() => setIsEditing(true)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 bg-gray-900 hover:bg-black text-white text-xs font-bold rounded-xl transition-colors cursor-pointer self-start sm:self-auto"
                    >
                        <Edit2 size={14} />
                        Edit Account Details
                    </button>
                ) : (
                    <div className="flex items-center gap-2.5 self-start sm:self-auto">
                        <button
                            type="button"
                            onClick={handleCancelEdit}
                            disabled={isSaving}
                            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                        >
                            <X size={14} />
                            Cancel
                        </button>
                        <button
                            type="submit"
                            form="provider-account-form"
                            disabled={isSaving}
                            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                        >
                            {isSaving ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />}
                            {isSaving ? "Saving..." : "Save Changes"}
                        </button>
                    </div>
                )}
            </div>

            {/* Summary Hero Card */}
            <div className="bg-white rounded-2xl border border-gray-200/80 p-6 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex items-start sm:items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
                        <Briefcase size={26} />
                    </div>
                    <div>
                        <div className="flex items-center gap-2.5 flex-wrap">
                            <h2 className="text-xl font-extrabold text-gray-900">
                                {provider.businessName || "Your Business"}
                            </h2>
                            <span
                                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                                    statusBadgeStyles[statusKey] || "bg-gray-100 text-gray-700 border-gray-200"
                                }`}
                            >
                                {statusKey}
                            </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500 mt-1.5">
                            <span className="flex items-center gap-1">
                                <Mail size={13} className="text-gray-400" />
                                {provider.email}
                            </span>
                            <span className="flex items-center gap-1">
                                <Phone size={13} className="text-gray-400" />
                                {provider.phone}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="grid grid-cols-3 gap-4 pt-4 md:pt-0 border-t md:border-t-0 border-gray-100 text-center">
                    <div className="px-3 py-2 bg-gray-50 rounded-xl border border-gray-100">
                        <span className="text-[11px] font-semibold text-gray-500 block">Rating</span>
                        <span className="text-sm font-extrabold text-gray-900 inline-flex items-center gap-1 mt-0.5">
                            <Star size={13} className="fill-amber-400 text-amber-400" />
                            {provider.averageRating ? provider.averageRating.toFixed(1) : "New"}
                        </span>
                    </div>
                    <div className="px-3 py-2 bg-gray-50 rounded-xl border border-gray-100">
                        <span className="text-[11px] font-semibold text-gray-500 block">Reviews</span>
                        <span className="text-sm font-extrabold text-gray-900 mt-0.5 block">
                            {provider.totalReview ?? 0}
                        </span>
                    </div>
                    <div className="px-3 py-2 bg-gray-50 rounded-xl border border-gray-100">
                        <span className="text-[11px] font-semibold text-gray-500 block">Jobs Done</span>
                        <span className="text-sm font-extrabold text-gray-900 mt-0.5 block">
                            {provider.completedJobs ?? 0}
                        </span>
                    </div>
                </div>
            </div>

            <form id="provider-account-form" onSubmit={handleSave} className="space-y-6">
                {/* Business & Contact Details */}
                <div className="bg-white rounded-2xl border border-gray-200/80 p-6 shadow-2xs space-y-5">
                    <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
                        <ShieldCheck size={18} className="text-indigo-600" />
                        <h3 className="text-base font-bold text-gray-900">Business & Contact Details</h3>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <InputField
                            inputLabel="Business Name"
                            value={form.businessName}
                            disabled={!isEditing}
                            onChange={(e) => handleFieldChange("businessName", e.target.value)}
                            placeholder="Enter business name"
                        />
                        <InputField
                            inputLabel="Contact Person"
                            value={form.contactPerson}
                            disabled={!isEditing}
                            onChange={(e) => handleFieldChange("contactPerson", e.target.value)}
                            placeholder="Primary contact name"
                        />
                        <InputField
                            inputLabel="Business Phone"
                            type="tel"
                            value={form.phone}
                            disabled={!isEditing}
                            onChange={(e) => handleFieldChange("phone", e.target.value)}
                            placeholder="10-digit phone number"
                        />
                        <InputField
                            inputLabel="Business Email"
                            type="email"
                            value={form.email}
                            disabled={!isEditing}
                            onChange={(e) => handleFieldChange("email", e.target.value)}
                            placeholder="business@example.com"
                        />
                        <InputField
                            inputLabel="Experience (Years)"
                            type="number"
                            min={0}
                            value={form.experience}
                            disabled={!isEditing}
                            onChange={(e) => handleFieldChange("experience", e.target.value)}
                        />
                        <InputField
                            inputLabel="Service Radius (km, 1 - 30)"
                            type="number"
                            min={1}
                            max={30}
                            value={form.serviceRadius}
                            disabled={!isEditing}
                            onChange={(e) => handleFieldChange("serviceRadius", e.target.value)}
                        />
                        <InputField
                            inputLabel="Average Response Time"
                            value={form.avgResponseTime}
                            disabled={!isEditing}
                            onChange={(e) => handleFieldChange("avgResponseTime", e.target.value)}
                            placeholder="e.g. 15 Min"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1.5">
                            About Business
                        </label>
                        <textarea
                            rows={3}
                            value={form.about}
                            disabled={!isEditing}
                            onChange={(e) => handleFieldChange("about", e.target.value)}
                            placeholder="Tell customers about your expertise, specializations, and service quality..."
                            className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-indigo-100 disabled:opacity-70 disabled:cursor-not-allowed"
                        />
                    </div>
                </div>

                {/* Onsite Travel & Diagnostic Pricing */}
                <div className="bg-white rounded-2xl border border-gray-200/80 p-6 shadow-2xs space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-3">
                        <div className="flex items-center gap-2">
                            <DollarSign size={18} className="text-blue-600" />
                            <h3 className="text-base font-bold text-gray-900">Onsite Travel & Diagnostic Pricing</h3>
                        </div>
                        <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                            {form.offersOnsite
                                ? `Onsite Enabled • Travel ₹${Number(form.travelFee || 0).toLocaleString("en-IN")}`
                                : "Non-Onsite Only (Workshop / Pick & Drop)"}
                        </span>
                    </div>

                    <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                            <p className="text-sm font-bold text-gray-900">Offer Onsite Service Visits</p>
                            <p className="text-xs text-gray-500 mt-0.5">
                                Enable this to accept onsite repair requests and collect a configured travel fee when customers book an onsite visit.
                            </p>
                        </div>
                        <button
                            type="button"
                            disabled={!isEditing}
                            onClick={() =>
                                setForm((prev) => ({
                                    ...prev,
                                    offersOnsite: !prev.offersOnsite,
                                    travelFee: !prev.offersOnsite ? prev.travelFee : "0",
                                }))
                            }
                            className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all shrink-0 ${
                                form.offersOnsite
                                    ? "bg-blue-600 text-white border-blue-600"
                                    : "bg-white text-gray-600 border-gray-300"
                            } ${isEditing ? "cursor-pointer" : "opacity-80 cursor-not-allowed"}`}
                        >
                            {form.offersOnsite ? "Onsite Enabled" : "Enable Onsite"}
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div>
                            <InputField
                                inputLabel="Onsite Travel Fee (₹)"
                                type="number"
                                min={categoryBounds.minTravelFee}
                                max={categoryBounds.maxTravelFee}
                                step="1"
                                value={form.offersOnsite ? form.travelFee : "0"}
                                disabled={!isEditing || !form.offersOnsite}
                                onChange={(e) => handleFieldChange("travelFee", e.target.value)}
                                placeholder="e.g. 150"
                            />
                            <p className="text-[11px] text-gray-500 mt-1">
                                {form.offersOnsite
                                    ? `Required for onsite visits. Category allowed range: ₹${categoryBounds.minTravelFee} – ₹${categoryBounds.maxTravelFee}.`
                                    : "Not applicable unless onsite service visits are enabled."}
                            </p>
                        </div>

                        <div>
                            <InputField
                                inputLabel="Default Diagnostic Fee (₹)"
                                type="number"
                                min={categoryBounds.minDiagnosticFee}
                                max={categoryBounds.maxDiagnosticFee}
                                step="1"
                                value={form.defaultDiagnosticFee}
                                disabled={!isEditing}
                                onChange={(e) => handleFieldChange("defaultDiagnosticFee", e.target.value)}
                                placeholder="e.g. 250"
                            />
                            <p className="text-[11px] text-gray-500 mt-1">
                                Default fee when actual diagnostic work is performed and customer declines the repair estimate. Allowed range: ₹{categoryBounds.minDiagnosticFee} – ₹{categoryBounds.maxDiagnosticFee}.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Working Availability */}
                <div className="bg-white rounded-2xl border border-gray-200/80 p-6 shadow-2xs space-y-5">
                    <div className="flex items-center gap-2 border-b border-gray-100 pb-3">
                        <Clock size={18} className="text-emerald-600" />
                        <h3 className="text-base font-bold text-gray-900">Availability & Working Hours</h3>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wider mb-2.5">
                            Working Days
                        </label>
                        <div className="flex flex-wrap gap-2">
                            {WEEK_DAYS.map((day) => {
                                const selected = form.days.includes(day.code);
                                return (
                                    <button
                                        key={day.code}
                                        type="button"
                                        disabled={!isEditing}
                                        onClick={() => handleToggleDay(day.code)}
                                        className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors ${
                                            selected
                                                ? "bg-gray-900 text-white border-gray-900"
                                                : "bg-gray-50 text-gray-500 border-gray-200"
                                        } ${
                                            isEditing
                                                ? "cursor-pointer hover:border-gray-400"
                                                : "cursor-default opacity-85"
                                        }`}
                                    >
                                        {day.short}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <InputField
                            inputLabel="Start Time"
                            value={form.startTime}
                            disabled={!isEditing}
                            onChange={(e) => handleFieldChange("startTime", e.target.value)}
                            placeholder="9:00 am"
                        />
                        <InputField
                            inputLabel="End Time"
                            value={form.endTime}
                            disabled={!isEditing}
                            onChange={(e) => handleFieldChange("endTime", e.target.value)}
                            placeholder="6:00 pm"
                        />
                    </div>
                </div>

                {/* Service Location & Address */}
                <div className="bg-white rounded-2xl border border-gray-200/80 p-6 shadow-2xs space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-3">
                        <div className="flex items-center gap-2">
                            <MapPin size={18} className="text-blue-600" />
                            <h3 className="text-base font-bold text-gray-900">Service Location & Address</h3>
                        </div>

                        {isEditing && (
                            <button
                                type="button"
                                onClick={handleUseCurrentLocation}
                                disabled={isLocating}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                            >
                                <Locate size={14} className={isLocating ? "animate-spin" : ""} />
                                {isLocating ? "Detecting..." : "Use Current Location"}
                            </button>
                        )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <InputField
                            inputLabel="Street"
                            value={form.street}
                            disabled={!isEditing}
                            onChange={(e) => handleFieldChange("street", e.target.value)}
                            placeholder="Street address"
                        />
                        <InputField
                            inputLabel="City"
                            value={form.city}
                            disabled={!isEditing}
                            onChange={(e) => handleFieldChange("city", e.target.value)}
                            placeholder="City"
                        />
                        <InputField
                            inputLabel="District"
                            value={form.district}
                            disabled={!isEditing}
                            onChange={(e) => handleFieldChange("district", e.target.value)}
                            placeholder="District"
                        />
                        <InputField
                            inputLabel="State"
                            value={form.state}
                            disabled={!isEditing}
                            onChange={(e) => handleFieldChange("state", e.target.value)}
                            placeholder="State"
                        />
                        <InputField
                            inputLabel="Pincode"
                            value={form.pincode}
                            disabled={!isEditing}
                            onChange={(e) => handleFieldChange("pincode", e.target.value)}
                            placeholder="6-digit pincode"
                        />
                    </div>

                    <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs text-gray-500">
                            <span>
                                {isEditing
                                    ? "Click on the map to adjust your service base pin"
                                    : "Service base location pin"}
                            </span>
                            {form.latitude !== null && form.longitude !== null && (
                                <span className="font-mono text-[11px]">
                                    {form.latitude.toFixed(5)}, {form.longitude.toFixed(5)}
                                </span>
                            )}
                        </div>
                        <div className={!isEditing ? "pointer-events-none opacity-90" : ""}>
                            <LocationPicker
                                className="h-64 w-full rounded-xl overflow-hidden border border-gray-200"
                                positionDetails={{
                                    latitude: form.latitude,
                                    longitude: form.longitude,
                                }}
                                onLocationSelect={(lat, lng) => {
                                    if (!isEditing) return;
                                    setForm((prev) => ({
                                        ...prev,
                                        latitude: lat,
                                        longitude: lng,
                                    }));
                                }}
                            />
                        </div>
                    </div>
                </div>
            </form>

            {/* Linked Personal User Account */}
            {user && (
                <div className="bg-white rounded-2xl border border-gray-200/80 p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 block">
                            Linked Login Account
                        </span>
                        <p className="text-sm font-bold text-gray-900 mt-0.5">
                            {user.name} <span className="font-normal text-gray-500">({user.email})</span>
                        </p>
                    </div>
                    <Link
                        to="/account/profile"
                        className="text-xs font-bold text-indigo-600 hover:text-indigo-800 hover:underline"
                    >
                        Manage Personal Profile & Password →
                    </Link>
                </div>
            )}
        </div>
    );
}
