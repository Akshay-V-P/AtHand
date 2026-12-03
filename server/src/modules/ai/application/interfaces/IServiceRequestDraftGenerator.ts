export interface ServiceRequestDraftGenerationInput {
    appliance?: string;
    symptoms: string[];
    checksPerformed: {
        check: string;
        result: string;
    }[];
    diagnosis?: string;
    availableCategories: string[];
}

export interface GeneratedServiceRequestDraft {
    title: string;
    description: string;
    categoryName: string | null;
}

export interface IServiceRequestDraftGenerator {
    generate(
        input: ServiceRequestDraftGenerationInput
    ): Promise<GeneratedServiceRequestDraft>;
}