import React, { useEffect } from "react";
import SideBar from "@/features/provider/applyAsProvider/components/SideBar";
import { Outlet, useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../../../../hooks/storeHook";
import { apiService } from "../services/apiService";
import {
    addDocument,
    setBusinessDetails,
    setLocationDetails,
    setServiceDetails,
} from "@/features/provider/applyAsProvider/store/providerApplicationSlice";
import { setProvider } from "@/features/provider/store/providerSlice";

const ApplyAsProviderLayout = () => {
    const user = useAppSelector((state) => state.auth.user);
    const provider = useAppSelector((state) => state.provider);
    const dispatch = useAppDispatch();
    const navigate = useNavigate();

    useEffect(() => {
        if (!provider.id) {
            apiService
                .getProvider(user?.id!)
                .then((response) => {
                    const providerData = response.data.data;
                    console.log(providerData)

                    if (providerData) {
                        if (providerData.status === "ACTIVE") navigate("/provider/dashboard");
                        dispatch(setProvider(providerData));
                    }
                })
                .catch((error) => console.log(error));
        }

        if (provider.status == "ACTIVE") navigate("/provider/dashboard");
    }, [provider]);


    useEffect(() => {
        apiService.getDraft(user?.id!).then((response) => {
            const {
                businessDetails,
                locationDetails,
                serviceDetails,
                documents,
            } = response.data.data;

            console.log(user?.id)

            if (businessDetails) {
                dispatch(setBusinessDetails(businessDetails));
            }

            if (locationDetails) {
                dispatch(setLocationDetails(locationDetails));
            }

            if (serviceDetails) {
                dispatch(setServiceDetails(serviceDetails));
            }

            if (documents && documents.length >= 1) {
                dispatch(addDocument(documents));
            }
        });
    }, []);

    return (
        <div className="md:flex overflow-hidden max-h-dvh">
            <SideBar />
            <Outlet />
        </div>
    );
};

export default ApplyAsProviderLayout;
