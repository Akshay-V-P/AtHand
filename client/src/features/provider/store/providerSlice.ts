import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { ProviderStatus } from "@/shared/enums/ProviderStatus";
import type { ILocationDetails } from "@/shared/types/ILocationDetails";

import type { IProviderAvailability } from "@/features/provider/applyAsProvider/dtos/UpdateProviderDTO";

interface ProviderState {
    id: string | null;
    businessName: string | null;
    contactPerson: string | null;
    phone: string | null;
    email: string | null;
    serviceCategory: string | null;
    location: ILocationDetails | null;
    serviceRadius: number | null;
    status: ProviderStatus | null;
    experience: number | null;
    averageRating: number | null;
    totalReview: number | null;
    completedJobs: number | null;
    about?: string | null;
    availability?: IProviderAvailability | null;
    avgResponseTime?: string | null;
    offersOnsite?: boolean;
    travelFee?: number;
    defaultDiagnosticFee?: number;
    documents?: string[];
    isLoading: boolean;
    hasChecked: boolean;
}

const initialState: ProviderState = {
    id: null,
    businessName: null,
    contactPerson: null,
    phone: null,
    email: null,
    serviceCategory: null,
    location: null,
    serviceRadius: null,
    status: null,
    experience: null,
    averageRating: null,
    totalReview: null,
    completedJobs: null,
    about: null,
    availability: null,
    avgResponseTime: null,
    offersOnsite: false,
    travelFee: 0,
    defaultDiagnosticFee: 0,
    isLoading: false,
    hasChecked: false,
};

type ProviderPayload = Omit<ProviderState, "isLoading" | "hasChecked"> & {
    isLoading?: boolean;
    hasChecked?: boolean;
};

const resetProviderFields = (state: ProviderState) => {
    state.businessName = null;
    state.contactPerson = null;
    state.phone = null;
    state.email = null;
    state.serviceCategory = null;
    state.location = null;
    state.serviceRadius = null;
    state.status = null;
    state.experience = null;
    state.averageRating = null;
    state.totalReview = null;
    state.completedJobs = null;
    state.about = null;
    state.availability = null;
    state.avgResponseTime = null;
    state.offersOnsite = false;
    state.travelFee = 0;
    state.defaultDiagnosticFee = 0;
    state.id = null;
    state.documents = [];
};

const providerSlice = createSlice({
    name: "provider",
    initialState,
    reducers: {
        setProvider: (state, action: PayloadAction<ProviderPayload | null>) => {
            if (!action.payload) {
                resetProviderFields(state);
                state.isLoading = false;
                state.hasChecked = true;
                return;
            }
            state.businessName = action.payload.businessName;
            state.contactPerson = action.payload.contactPerson;
            state.phone = action.payload.phone;
            state.email = action.payload.email;
            state.serviceCategory = action.payload.serviceCategory;
            state.location = action.payload.location;
            state.serviceRadius = action.payload.serviceRadius;
            state.status = action.payload.status;
            state.experience = action.payload.experience;
            state.averageRating = action.payload.averageRating;
            state.totalReview = action.payload.totalReview;
            state.completedJobs = action.payload.completedJobs;
            state.about = action.payload.about ?? null;
            state.availability = action.payload.availability ?? null;
            state.avgResponseTime = action.payload.avgResponseTime ?? null;
            state.offersOnsite = Boolean(action.payload.offersOnsite);
            state.travelFee = action.payload.travelFee ?? 0;
            state.defaultDiagnosticFee = action.payload.defaultDiagnosticFee ?? 0;
            state.id = action.payload.id;
            state.documents = action.payload.documents;
            state.isLoading = false;
            state.hasChecked = true;
        },
        setLoading: (state, action: PayloadAction<boolean>) => {
            state.isLoading = action.payload;
        },
        clearProvider: (state) => {
            resetProviderFields(state);
            state.isLoading = false;
            state.hasChecked = false;
        },
    },
});

export const { setProvider, clearProvider, setLoading } = providerSlice.actions;
export default providerSlice.reducer;
