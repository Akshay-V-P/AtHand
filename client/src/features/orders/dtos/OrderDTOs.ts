export type OrderStatus =
    | 'PENDING'
    | 'REQUESTED'
    | 'TRAVEL_FEE_PENDING'
    | 'ACCEPTED'
    | 'SCHEDULED'
    | 'DIAGNOSIS_IN_PROGRESS'
    | 'ESTIMATE_PENDING_APPROVAL'
    | 'DIAGNOSTIC_FEE_PENDING'
    | 'REPAIR_IN_PROGRESS'
    | 'WAITING_FOR_PAYMENT'
    | 'IN_PROGRESS'
    | 'AWAITING_CUSTOMER'
    | 'COMPLETED'
    | 'CLOSED_WITHOUT_REPAIR'
    | 'CANCELLED'
    | 'pending'
    | 'scheduled'
    | 'repair_in_progress'
    | 'estimate_pending_approval'
    | 'waiting_for_payment'
    | 'completed'
    | 'closed_without_repair'
    | 'cancelled';

export type WorkStage =
    | 'IN_TRANSIT'
    | 'DIAGNOSIS'
    | 'REPAIR'
    | 'TESTING'
    | 'READY_FOR_DELIVERY';

export type ServiceMode = 'ONSITE' | 'WORKSHOP' | 'COLLECTION_AND_RETURN';

export interface IAppointmentDetails {
    scheduledDate: string | Date;
    timeSlot?: string;
    serviceAddress?: any;
    accessInstructions?: string;
    confirmedAt?: string | Date;
}

export interface IDiagnosisDetails {
    summary?: string;
    identifiedIssues?: string[];
    completedAt?: string | Date;
}

export interface IEstimateItem {
    title: string;
    amount: number;
    type?: string;
}

export interface IRepairEstimate {
    items: IEstimateItem[];
    laborCost: number;
    partsCost: number;
    otherCharges?: number;
    totalAmount: number;
    estimatedRepairTime?: string;
    warranty?: string;
    notes?: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'NOT_REQUIRED';
    rejectionReason?: string;
    submittedAt?: string | Date;
    decidedAt?: string | Date;
}

export interface IWorkProofPhoto {
    url: string;
    caption: string;
}

export interface ICompletionDetails {
    notes?: string;
    workProofPhotos?: IWorkProofPhoto[];
    completedAt?: string | Date;
}

export interface IPaymentDetails {
    diagnosisFee?: number;
    repairFee?: number;
    totalAmount?: number;
    status: 'PENDING' | 'PAID' | 'REFUNDED' | 'FAILED' | 'UNPAID';
    paymentMethod?: string;
    paidAt?: string | Date;
    transactionReference?: string;
}

export type ChargePaymentStatus = 'NOT_REQUIRED' | 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';

export interface ITravelCharge {
    applicable: boolean;
    amount: number;
    paymentStatus: ChargePaymentStatus;
    paymentReference?: string;
    paidAt?: string | Date;
}

export interface IDiagnosticCharge {
    performed: boolean;
    fee: number;
    configuredFeeSnapshot?: number;
    status: ChargePaymentStatus;
    description?: string;
    paymentReference?: string;
    paidAt?: string | Date;
}

export interface IOrderCharges {
    travel: ITravelCharge;
    diagnostic: IDiagnosticCharge;
}

export interface IOrderReviewReply {
    message: string;
    repliedAt: string | Date;
    updatedAt?: string | Date;
}

export interface IOrderReview {
    rating: number;
    comment?: string;
    reviewedAt?: string | Date;
    reply?: IOrderReviewReply;
}

export type ProviderReviewFilter = 'all' | 'unreplied' | 'five_star' | 'low_rated';

export interface ProviderManagedReviewItem {
    orderId: string;
    orderNumber: string;
    rating: number;
    comment: string;
    reviewedAt: string;
    customerName: string;
    customerPhotoUrl: string | null;
    serviceTitle: string;
    categoryId?: string;
    categoryName?: string;
    reply?: {
        message: string;
        repliedAt: string;
        updatedAt?: string;
    };
}

export interface ProviderReviewsStats {
    averageRating: number;
    totalReviews: number;
    unrepliedCount: number;
    repliedCount: number;
    responseRate: number;
    avgResponseTimeHours: number | null;
    ratingBreakdown: Array<{
        stars: number;
        count: number;
        percentage: number;
    }>;
}

export interface ProviderReviewsResponse {
    items: ProviderManagedReviewItem[];
    totalItems: number;
    page: number;
    limit: number;
    totalPages: number;
    stats: ProviderReviewsStats;
    categories: Array<{ id: string; name: string }>;
}

export interface Order {
    id: string;
    _id?: string;
    orderNumber: string;
    requestId: string | any;
    quoteId: string;
    providerId: string | any;
    customerId: string | any;
    serviceMode: ServiceMode;
    initialQuoteAmount: number;
    finalAmount?: number;
    isAmountRevised: boolean;
    revisionNotes?: string;
    status: OrderStatus;
    workStage?: WorkStage;
    appointment?: IAppointmentDetails;
    diagnosis?: IDiagnosisDetails;
    repairEstimate?: IRepairEstimate;
    completionDetails?: ICompletionDetails;
    payment?: IPaymentDetails;
    charges?: IOrderCharges;
    review?: IOrderReview;
    createdAt?: string;
    updatedAt?: string;
}

export interface AcceptQuoteDTO {
    quoteId: string;
    appointmentDate?: string;
    timeSlot?: string;
    accessInstructions?: string;
}

export interface SubmitDiagnosisDTO {
    summary: string;
    identifiedIssues?: string[];
}

export interface SubmitRepairEstimateDTO {
    items: IEstimateItem[];
    laborCost: number;
    partsCost: number;
    otherCharges?: number;
    totalAmount: number;
    estimatedRepairTime?: string;
    warranty?: string;
    notes?: string;
    updatedIssues?: string[];
    diagnosticPerformed?: boolean;
    diagnosticFee?: number;
    diagnosticWorkDescription?: string;
}

export interface CustomerEstimateDecisionDTO {
    action?: 'APPROVE' | 'DECLINE';
    reason?: string;
    decision?: 'APPROVED' | 'REJECTED';
    rejectionReason?: string;
}

export interface CompleteRepairDTO {
    notes?: string;
    workProofPhotos?: IWorkProofPhoto[];
}

export interface ProcessPaymentDTO {
    paymentMethod: 'ONLINE' | 'CASH' | 'UPI';
    transactionReference?: string;
}

export interface SubmitReviewDTO {
    rating: number;
    comment?: string;
}
