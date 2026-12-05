import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { orderApi } from '@/features/orders/api/orderApi';
import type { Order, OrderStatus, WorkStage, IEstimateItem, IWorkProofPhoto } from '@/features/orders/dtos/OrderDTOs';
import { uploadFileToS3, resolveMultipleDisplayUrls } from '../../../../services/imageService';
import PresignedImage from '../../../../shared/components/PresignedImage';
import { useRealtimeEvents } from '@/shared/hooks/useRealtimeEvents';
import { useAppSelector } from '@/hooks/storeHook';
import {
    ArrowLeft,
    Wrench,
    CheckCircle2,
    Calendar,
    MapPin,
    DollarSign,
    Plus,
    Trash2,
    Camera,
    RefreshCw,
    Check,
    Star,
    Phone,
    User,
    FileText,
    AlertCircle,
    ZoomIn,
    Image as ImageIcon,
    MessageSquare,
    LifeBuoy
} from 'lucide-react';
import toast from 'react-hot-toast';
import { ChatDrawer, useChatSummary } from '@/features/chat';
import { CreateTicketModal } from '@/features/tickets';

export default function ManageRepairOrder() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const providerState = useAppSelector((state) => state.provider);

    const [order, setOrder] = useState<Order | null>(null);
    const [loading, setLoading] = useState(true);
    const [requestMediaUrls, setRequestMediaUrls] = useState<string[]>([]);
    const [activeImagePreview, setActiveImagePreview] = useState<string | null>(null);
    const [isChatOpen, setIsChatOpen] = useState(false);
    const [isRaiseTicketOpen, setIsRaiseTicketOpen] = useState(false);

    const orderDbId = order?.id || order?._id;
    const { unreadCount: orderChatUnreadCount } = useChatSummary(
        'ORDER',
        orderDbId,
        Boolean(orderDbId)
    );

    // Diagnosis Form State
    const [diagnosisSummary, setDiagnosisSummary] = useState('');
    const [identifiedIssues, setIdentifiedIssues] = useState<string[]>(['']);
    const [isSubmittingDiagnosis, setIsSubmittingDiagnosis] = useState(false);

    // Estimate Form State
    const [estimateItems, setEstimateItems] = useState<IEstimateItem[]>([
        { title: '', amount: 0, type: 'PARTS' }
    ]);
    const [partsCost, setPartsCost] = useState<number>(0);
    const [laborCost, setLaborCost] = useState<number>(0);
    const [warranty, setWarranty] = useState<string>('30-day service warranty');
    const [repairNotes, setRepairNotes] = useState<string>('');
    const [diagnosticPerformed, setDiagnosticPerformed] = useState<boolean>(false);
    const [diagnosticFee, setDiagnosticFee] = useState<number>(0);
    const [diagnosticWorkDescription, setDiagnosticWorkDescription] = useState<string>('');
    const [isSubmittingEstimate, setIsSubmittingEstimate] = useState(false);

    // Completion Form State
    const [completionNotes, setCompletionNotes] = useState('');
    const [workProofPhotos, setWorkProofPhotos] = useState<IWorkProofPhoto[]>([]);
    const [isSubmittingCompletion, setIsSubmittingCompletion] = useState(false);
    const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

    const fetchOrderDetails = async (silent = false) => {
        if (!id) return;
        try {
            if (!silent) setLoading(true);
            const res = await orderApi.getOrderById(id);
            if (res.data.success && res.data.data) {
                const ord = res.data.data;
                setOrder(ord);

                if (!silent) {
                    // Populate Diagnosis
                    if (ord.diagnosis?.summary) {
                        setDiagnosisSummary(ord.diagnosis.summary);
                    }
                    if (ord.diagnosis?.identifiedIssues && ord.diagnosis.identifiedIssues.length > 0) {
                        setIdentifiedIssues(ord.diagnosis.identifiedIssues);
                    }

                    // Populate Estimate
                    if (ord.repairEstimate?.items && ord.repairEstimate.items.length > 0) {
                        setEstimateItems(ord.repairEstimate.items);
                    }
                    if (ord.repairEstimate?.partsCost !== undefined) {
                        setPartsCost(ord.repairEstimate.partsCost);
                    }
                    if (ord.repairEstimate?.laborCost !== undefined) {
                        setLaborCost(ord.repairEstimate.laborCost);
                    } else if (!ord.repairEstimate?.items && ord.initialQuoteAmount) {
                        setLaborCost(ord.initialQuoteAmount);
                    }
                    if (ord.repairEstimate?.warranty) {
                        setWarranty(ord.repairEstimate.warranty);
                    }
                    if (ord.repairEstimate?.notes) {
                        setRepairNotes(ord.repairEstimate.notes);
                    }

                    // Populate Diagnostic Charge Snapshot or Provider Default
                    const configuredDiagDefault =
                        typeof ord.providerId === 'object' && ord.providerId?.defaultDiagnosticFee !== undefined
                            ? Number(ord.providerId.defaultDiagnosticFee)
                            : Number(providerState?.defaultDiagnosticFee ?? 0);

                    if (ord.charges?.diagnostic) {
                        setDiagnosticPerformed(Boolean(ord.charges.diagnostic.performed));
                        setDiagnosticFee(
                            ord.charges.diagnostic.performed
                                ? Number(ord.charges.diagnostic.fee ?? configuredDiagDefault)
                                : configuredDiagDefault
                        );
                        setDiagnosticWorkDescription(ord.charges.diagnostic.description || '');
                    } else {
                        setDiagnosticPerformed(false);
                        setDiagnosticFee(configuredDiagDefault);
                        setDiagnosticWorkDescription('');
                    }

                    // Populate Completion
                    if (ord.completionDetails?.notes) {
                        setCompletionNotes(ord.completionDetails.notes);
                    }
                    if (ord.completionDetails?.workProofPhotos && ord.completionDetails.workProofPhotos.length > 0) {
                        setWorkProofPhotos(ord.completionDetails.workProofPhotos);
                    }

                    // Load Customer Request Media Photos
                    const reqData = ord.requestId;
                    if (reqData && typeof reqData === 'object' && reqData.media && reqData.media.length > 0) {
                        try {
                            const urls = await resolveMultipleDisplayUrls(reqData.media);
                            setRequestMediaUrls(urls);
                        } catch (mediaError) {
                            console.error('Failed to fetch request image URLs', mediaError);
                        }
                    }
                }
            }
        } catch (error: any) {
            console.error('Failed to load order', error);
            if (!silent) {
                toast.error(error.response?.data?.message || 'Failed to load order details');
                navigate('/provider/dashboard/repairs');
            }
        } finally {
            if (!silent) setLoading(false);
        }
    };

    useEffect(() => {
        fetchOrderDetails();
    }, [id]);

    useRealtimeEvents(
        ['order:sync'],
        (payload) => {
            if (!payload.orderId || payload.orderId === id) {
                void fetchOrderDetails(true);
            }
        },
        () => {
            void fetchOrderDetails(true);
        },
        Boolean(id)
    );

    // Handle Diagnosis submission
    const handleSaveDiagnosis = async () => {
        if (!id) return;
        if (!diagnosisSummary.trim()) {
            toast.error('Please enter a diagnosis summary');
            return;
        }

        const filteredIssues = identifiedIssues.filter(i => i.trim().length > 0);
        try {
            setIsSubmittingDiagnosis(true);
            const res = await orderApi.submitDiagnosis(id, {
                summary: diagnosisSummary,
                identifiedIssues: filteredIssues
            });
            if (res.data.success) {
                toast.success('Diagnosis and identified problems recorded successfully!');
                setOrder(res.data.data);
            }
        } catch (error: any) {
            toast.error(error.response?.data?.message || 'Failed to record diagnosis');
        } finally {
            setIsSubmittingDiagnosis(false);
        }
    };

    // Handle Estimate submission
    const handleSaveEstimate = async () => {
        if (!id) return;
        const directParts = Number(partsCost || 0);
        const validItems = estimateItems.filter(item => item.title.trim().length > 0 && item.amount > 0);
        const itemsParts = validItems.reduce((acc, curr) => acc + Number(curr.amount || 0), 0);
        const finalPartsTotal = directParts > 0 ? directParts : itemsParts;
        const finalLaborTotal = Number(laborCost || 0);

        if (finalPartsTotal < 0 || finalLaborTotal < 0) {
            toast.error('Parts and labor charges cannot be negative');
            return;
        }
        if (finalPartsTotal === 0 && finalLaborTotal === 0 && diagnosticPerformed) {
            toast.error('Please provide at least a parts charge or labor charge for the repair estimate');
            return;
        }

        if (diagnosticPerformed && !diagnosticWorkDescription.trim()) {
            toast.error('Please describe the diagnostic work performed');
            return;
        }

        const effectiveDiagnosticFee = diagnosticPerformed ? Number(diagnosticFee || 0) : 0;
        if (diagnosticPerformed && (isNaN(effectiveDiagnosticFee) || effectiveDiagnosticFee < 0)) {
            toast.error('Please enter a valid non-negative diagnostic fee');
            return;
        }

        const itemsToSubmit = validItems.length > 0 ? validItems : [
            ...(finalPartsTotal > 0 ? [{ title: 'Repair Parts & Components', amount: finalPartsTotal, type: 'PARTS' }] : []),
            ...(finalLaborTotal > 0 ? [{ title: 'Service & Repair Labor', amount: finalLaborTotal, type: 'SERVICE' }] : []),
        ];

        const totalAmount = finalPartsTotal + finalLaborTotal;

        try {
            setIsSubmittingEstimate(true);
            const res = await orderApi.submitRepairEstimate(id, {
                items: itemsToSubmit,
                partsCost: finalPartsTotal,
                laborCost: finalLaborTotal,
                totalAmount,
                warranty,
                notes: repairNotes,
                updatedIssues: identifiedIssues.filter(i => i.trim().length > 0),
                diagnosticPerformed,
                diagnosticFee: effectiveDiagnosticFee,
                diagnosticWorkDescription: diagnosticWorkDescription.trim() || undefined,
            });
            if (res.data.success) {
                toast.success('Updated bill and problems submitted to customer for approval!');
                setOrder(res.data.data);
            }
        } catch (error: any) {
            toast.error(error.response?.data?.message || 'Failed to submit estimate');
        } finally {
            setIsSubmittingEstimate(false);
        }
    };

    // Handle Completion submission
    const handleCompleteRepair = async () => {
        if (!id) return;
        try {
            setIsSubmittingCompletion(true);
            const res = await orderApi.completeRepair(id, {
                notes: completionNotes || 'Repair completed and verified working',
                workProofPhotos: workProofPhotos.filter(p => p.url && p.caption)
            });
            if (res.data.success) {
                toast.success('Repair marked as complete! Awaiting customer payment.');
                setOrder(res.data.data);
            }
        } catch (error: any) {
            toast.error(error.response?.data?.message || 'Failed to complete repair');
        } finally {
            setIsSubmittingCompletion(false);
        }
    };

    // Add Issue line
    const addIssueField = () => {
        setIdentifiedIssues(prev => [...prev, '']);
    };

    // Update Issue line
    const updateIssueField = (index: number, val: string) => {
        setIdentifiedIssues(prev => {
            const next = [...prev];
            next[index] = val;
            return next;
        });
    };

    // Remove Issue line
    const removeIssueField = (index: number) => {
        setIdentifiedIssues(prev => prev.filter((_, idx) => idx !== index));
    };

    // Add Item to Estimate
    const addEstimateItem = () => {
        setEstimateItems(prev => [...prev, { title: '', amount: 0, type: 'PARTS' }]);
    };

    // Update Item in Estimate
    const updateEstimateItem = (index: number, key: keyof IEstimateItem, val: any) => {
        setEstimateItems(prev => {
            const next = [...prev];
            next[index] = { ...next[index], [key]: val };
            return next;
        });
    };

    // Remove Item from Estimate
    const removeEstimateItem = (index: number) => {
        setEstimateItems(prev => prev.filter((_, idx) => idx !== index));
    };

    // Handle photo upload
    const handleUploadProofPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files || e.target.files.length === 0) return;
        const file = e.target.files[0];
        try {
            setIsUploadingPhoto(true);
            const key = await uploadFileToS3(file, '/auth/profile-upload-url');
            setWorkProofPhotos(prev => [...prev, { url: key, caption: file.name }]);
            toast.success('Proof photo uploaded');
        } catch (err) {
            console.error(err);
            toast.error('Failed to upload photo');
        } finally {
            setIsUploadingPhoto(false);
        }
    };

    const getStatusBadge = (status: OrderStatus | string) => {
        const map: Record<string, { label: string; bg: string; text: string }> = {
            REQUESTED: { label: 'Requested', bg: 'bg-gray-100', text: 'text-gray-700' },
            TRAVEL_FEE_PENDING: { label: 'Travel Fee Due', bg: 'bg-amber-100', text: 'text-amber-800' },
            ACCEPTED: { label: 'Accepted', bg: 'bg-blue-100', text: 'text-blue-800' },
            SCHEDULED: { label: 'Scheduled', bg: 'bg-blue-100', text: 'text-blue-800' },
            DIAGNOSIS_IN_PROGRESS: { label: 'Diagnosing', bg: 'bg-amber-100', text: 'text-amber-800' },
            ESTIMATE_PENDING_APPROVAL: { label: 'Awaiting Estimate Approval', bg: 'bg-purple-100', text: 'text-purple-800' },
            DIAGNOSTIC_FEE_PENDING: { label: 'Diagnostic Fee Due', bg: 'bg-orange-100', text: 'text-orange-800' },
            REPAIR_IN_PROGRESS: { label: 'Repairing', bg: 'bg-cyan-100', text: 'text-cyan-800' },
            WAITING_FOR_PAYMENT: { label: 'Waiting for Payment', bg: 'bg-orange-100', text: 'text-orange-800' },
            IN_PROGRESS: { label: 'In Progress', bg: 'bg-cyan-100', text: 'text-cyan-800' },
            AWAITING_CUSTOMER: { label: 'Awaiting Customer', bg: 'bg-purple-100', text: 'text-purple-800' },
            COMPLETED: { label: 'Completed', bg: 'bg-emerald-100', text: 'text-emerald-800' },
            CLOSED_WITHOUT_REPAIR: { label: 'Declined by Customer', bg: 'bg-rose-100', text: 'text-rose-800' },
            CANCELLED: { label: 'Cancelled', bg: 'bg-rose-100', text: 'text-rose-800' },
            // Fallbacks for backwards compatibility
            pending: { label: 'Pending Acceptance', bg: 'bg-gray-100', text: 'text-gray-700' },
            scheduled: { label: 'Scheduled', bg: 'bg-blue-100', text: 'text-blue-800' },
            repair_in_progress: { label: 'In Progress', bg: 'bg-cyan-100', text: 'text-cyan-800' },
            estimate_pending_approval: { label: 'Estimate Pending', bg: 'bg-purple-100', text: 'text-purple-800' },
            waiting_for_payment: { label: 'Waiting for Payment', bg: 'bg-orange-100', text: 'text-orange-800' },
            completed: { label: 'Completed', bg: 'bg-emerald-100', text: 'text-emerald-800' },
            closed_without_repair: { label: 'Closed (Declined)', bg: 'bg-rose-100', text: 'text-rose-800' },
            cancelled: { label: 'Cancelled', bg: 'bg-rose-100', text: 'text-rose-800' },
        };
        const config = map[status] || { label: String(status).replace(/_/g, ' '), bg: 'bg-gray-100', text: 'text-gray-700' };
        return (
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${config.bg} ${config.text}`}>
                {config.label}
            </span>
        );
    };

    const getWorkStageBadge = (stage?: WorkStage | string) => {
        if (!stage) return null;
        const map: Record<string, { label: string; bg: string; text: string }> = {
            IN_TRANSIT: { label: 'In Transit', bg: 'bg-amber-50', text: 'text-amber-800' },
            DIAGNOSIS: { label: 'Diagnosing', bg: 'bg-orange-50', text: 'text-orange-800' },
            REPAIR: { label: 'Repairing', bg: 'bg-indigo-50', text: 'text-indigo-800' },
            TESTING: { label: 'Testing', bg: 'bg-teal-50', text: 'text-teal-800' },
            READY_FOR_DELIVERY: { label: 'Ready for Delivery', bg: 'bg-emerald-50', text: 'text-emerald-800' },
        };
        const config = map[stage] || { label: String(stage).replace(/_/g, ' '), bg: 'bg-gray-50', text: 'text-gray-700' };
        return (
            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${config.bg} ${config.text} border border-current/15`}>
                {config.label}
            </span>
        );
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center py-24">
                <div className="w-10 h-10 border-3 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            </div>
        );
    }

    if (!order) return null;

    const normalizedStatus = String(order.status || '').toUpperCase();
    const isTravelFeePending =
        normalizedStatus === 'TRAVEL_FEE_PENDING' ||
        (Boolean(order.charges?.travel?.applicable) && order.charges?.travel?.paymentStatus !== 'PAID');
    const isDiagnosticFeePending = normalizedStatus === 'DIAGNOSTIC_FEE_PENDING';

    const isEstimateSentOrLater =
        isTravelFeePending ||
        Boolean(order.isAmountRevised) ||
        order.repairEstimate?.status === 'PENDING' ||
        [
            'ESTIMATE_PENDING_APPROVAL',
            'DIAGNOSTIC_FEE_PENDING',
            'REPAIR_IN_PROGRESS',
            'WAITING_FOR_PAYMENT',
            'COMPLETED',
            'CLOSED_WITHOUT_REPAIR',
            'CANCELLED',
        ].includes(normalizedStatus);

    const isRepairCompleted =
        isTravelFeePending ||
        isDiagnosticFeePending ||
        Boolean(order.completionDetails?.completedAt) ||
        ['WAITING_FOR_PAYMENT', 'COMPLETED', 'CLOSED_WITHOUT_REPAIR', 'CANCELLED'].includes(normalizedStatus);

    const isOrderPaid =
        order.payment?.status === 'PAID' || normalizedStatus === 'COMPLETED';

    const requestData = typeof order.requestId === 'object' ? order.requestId : null;
    const itemsPartsTotal = estimateItems.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
    const partsTotal = Number(partsCost) > 0 ? Number(partsCost) : itemsPartsTotal;
    const calculatedTotal = partsTotal + (Number(laborCost) || 0);

    const categoryCommission = typeof (requestData as any)?.categoryId?.commissionPercentage === 'number'
        ? (requestData as any).categoryId.commissionPercentage
        : 12;
    const partsCommissionRate = categoryCommission / 2;
    const labourCommissionRate = categoryCommission;

    const partsCommissionAmt = Math.round((partsTotal * (partsCommissionRate / 100)) * 100) / 100;
    const labourCommissionAmt = Math.round(((Number(laborCost) || 0) * (labourCommissionRate / 100)) * 100) / 100;
    const totalCommissionAmt = Math.round((partsCommissionAmt + labourCommissionAmt) * 100) / 100;
    const expectedEarnings = Math.round((calculatedTotal - totalCommissionAmt) * 100) / 100;

    return (
        <div className="p-6 max-w-5xl mx-auto space-y-6">
            {/* Top Navigation */}
            <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => navigate('/provider/dashboard/repairs')}
                        className="p-2.5 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 text-gray-700 cursor-pointer transition-all"
                    >
                        <ArrowLeft size={18} />
                    </button>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xl font-extrabold text-gray-900 tracking-tight">
                                Repair Order #{order.orderNumber}
                            </span>
                            {getStatusBadge(order.status)}
                            {order.workStage && getWorkStageBadge(order.workStage)}
                            {isOrderPaid && (
                                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1">
                                    <CheckCircle2 size={12} /> Payment Received
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-gray-500">Service Mode: {order.serviceMode || 'ONSITE'}</p>
                    </div>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                    <button
                        type="button"
                        onClick={() => setIsRaiseTicketOpen(true)}
                        className="px-3.5 py-2.5 bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 rounded-xl text-xs font-bold transition-all shadow-2xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                        <LifeBuoy size={15} className="text-amber-600" />
                        <span>Raise Ticket</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setIsChatOpen(true)}
                        className="relative px-4 py-2.5 bg-gray-900 hover:bg-black text-white rounded-xl text-xs font-bold transition-all shadow-2xs inline-flex items-center gap-2 cursor-pointer"
                    >
                        <MessageSquare size={15} />
                        <span>Chat with Customer</span>
                        {orderChatUnreadCount > 0 && (
                            <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold inline-flex items-center justify-center leading-none">
                                {orderChatUnreadCount > 99 ? '99+' : orderChatUnreadCount}
                            </span>
                        )}
                    </button>
                </div>
            </div>

            {/* SERVICE REQUEST DETAILS (Full Customer Issue & Details) */}
            {requestData && (
                <div className="bg-gradient-to-br from-blue-50/90 via-sky-50/50 to-amber-50/40 rounded-2xl p-6 border border-blue-100 shadow-2xs space-y-4">
                    <div className="flex items-start justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-blue-600 text-white uppercase tracking-wider">
                                    Customer Request
                                </span>
                                {requestData.urgency && (
                                    <span className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                                        requestData.urgency === 'EMERGENCY'
                                            ? 'bg-red-100 text-red-800 border border-red-200'
                                            : requestData.urgency === 'HIGH'
                                            ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                            : 'bg-gray-100 text-gray-700'
                                    }`}>
                                        Urgency: {requestData.urgency}
                                    </span>
                                )}
                            </div>
                            <h2 className="text-lg sm:text-xl font-extrabold text-gray-900 mt-2">
                                {requestData.title}
                            </h2>
                            {requestData.productBrand && (
                                <p className="text-xs sm:text-sm font-semibold text-blue-700 mt-0.5">
                                    Device / Product: {requestData.productBrand} {requestData.productModel || ''}
                                </p>
                            )}
                        </div>

                        <div className="text-right shrink-0">
                            <span className="text-xs text-gray-500 block">Agreed Initial Quote</span>
                            <span className="text-lg font-black text-gray-900">
                                ₹{order.initialQuoteAmount?.toLocaleString()}
                            </span>
                        </div>
                    </div>

                    {/* Customer Problem Description */}
                    <div className="bg-white/80 rounded-xl p-3.5 border border-blue-100/80">
                        <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block mb-1">
                            Customer's Problem Description
                        </span>
                        <p className="text-xs sm:text-sm text-gray-700 leading-relaxed font-normal">
                            {requestData.description || 'No description provided.'}
                        </p>
                    </div>

                    {/* Customer Uploaded Damage Photos */}
                    {requestMediaUrls.length > 0 && (
                        <div>
                            <span className="text-[11px] font-bold text-gray-600 uppercase tracking-wider block mb-2 flex items-center gap-1.5">
                                <ImageIcon size={14} className="text-blue-600" />
                                Customer Attached Photos ({requestMediaUrls.length})
                            </span>
                            <div className="flex items-center gap-3 overflow-x-auto pb-1">
                                {requestMediaUrls.map((url, idx) => (
                                    <div
                                        key={idx}
                                        onClick={() => setActiveImagePreview(url)}
                                        className="relative w-20 h-20 rounded-xl overflow-hidden border border-gray-200 shadow-2xs shrink-0 cursor-pointer group hover:border-blue-500 transition-all"
                                    >
                                        <img src={url} alt={`Request Attachment ${idx + 1}`} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                                        <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                                            <ZoomIn size={16} />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Customer & Service Summary Card */}
            <div className="bg-white rounded-2xl p-5 border border-gray-200/80 shadow-2xs grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                    <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Customer</span>
                    <p className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                        <User size={15} className="text-gray-500" />
                        {order.customerId?.name || 'Customer'}
                    </p>
                    <p className="text-xs text-gray-600 mt-0.5 flex items-center gap-1">
                        <Phone size={12} className="text-gray-400" />
                        {order.customerId?.phone || 'Contact provided on order'}
                    </p>
                </div>

                <div>
                    <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Address / Handover</span>
                    <p className="text-xs text-gray-700 flex items-start gap-1">
                        <MapPin size={13} className="text-blue-600 shrink-0 mt-0.5" />
                        <span>
                            {order.appointment?.serviceAddress?.houseName ? `${order.appointment.serviceAddress.houseName}, ` : ''}
                            {order.appointment?.serviceAddress?.city || 'Local Customer Address'}
                        </span>
                    </p>
                    {order.appointment?.accessInstructions && (
                        <p className="text-[11px] text-gray-500 italic mt-1">
                            Note: "{order.appointment.accessInstructions}"
                        </p>
                    )}
                </div>

                <div>
                    <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Appointment Schedule</span>
                    <p className="text-xs font-semibold text-gray-800 flex items-center gap-1">
                        <Calendar size={13} className="text-emerald-600" />
                        {order.appointment?.scheduledDate
                            ? new Date(order.appointment.scheduledDate).toLocaleDateString('en-US', {
                                weekday: 'short',
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric'
                            })
                            : 'To be scheduled'}
                    </p>
                    {order.appointment?.timeSlot && (
                        <p className="text-[11px] text-gray-500 mt-0.5">Time: {order.appointment.timeSlot}</p>
                    )}
                </div>
            </div>

            {/* Travel Fee & Diagnostic Fee Lifecycle Banners */}
            {isTravelFeePending && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <AlertCircle size={20} className="text-amber-600 shrink-0" />
                        <div>
                            <p className="text-sm font-extrabold text-amber-900">
                                Awaiting Customer Onsite Travel Fee Payment
                            </p>
                            <p className="text-xs text-amber-800">
                                Diagnosis and updated billing unlock automatically once the customer pays the ₹{(order.charges?.travel?.amount ?? 0).toLocaleString()} onsite travel fee.
                            </p>
                        </div>
                    </div>
                    <span className="text-sm font-black text-amber-900 shrink-0">
                        ₹{(order.charges?.travel?.amount ?? 0).toLocaleString()} Due
                    </span>
                </div>
            )}

            {order.charges?.travel?.applicable && order.charges.travel.paymentStatus === 'PAID' && (
                <div className="bg-blue-50/80 border border-blue-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-blue-900 font-semibold">
                        <CheckCircle2 size={16} className="text-blue-600" />
                        <span>Onsite Travel Fee Paid by Customer: ₹{order.charges.travel.amount.toLocaleString()}</span>
                    </div>
                    <span className="text-blue-700 font-medium">
                        Settled to your provider wallet (subject to category commission)
                    </span>
                </div>
            )}

            {isDiagnosticFeePending && (
                <div className="bg-orange-50 border border-orange-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <AlertCircle size={20} className="text-orange-600 shrink-0" />
                        <div>
                            <p className="text-sm font-extrabold text-orange-950">
                                Estimate Declined — Diagnostic Fee Payment Pending
                            </p>
                            <p className="text-xs text-orange-800">
                                Customer declined the repair estimate. Once they pay the snapshotted diagnostic fee of ₹{(order.charges?.diagnostic?.fee ?? 0).toLocaleString()}, your net earnings will be credited and the order will close.
                            </p>
                        </div>
                    </div>
                    <span className="text-sm font-black text-orange-900 shrink-0">
                        ₹{(order.charges?.diagnostic?.fee ?? 0).toLocaleString()} Pending
                    </span>
                </div>
            )}

            {normalizedStatus === 'CLOSED_WITHOUT_REPAIR' && (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5 text-slate-800">
                        <CheckCircle2 size={18} className="text-slate-600 shrink-0" />
                        <div>
                            <span className="font-bold block text-sm">Order Closed Without Repair</span>
                            <span className="text-slate-600">
                                {order.charges?.diagnostic?.performed && (order.charges?.diagnostic?.fee ?? 0) > 0
                                    ? `Diagnostic fee of ₹${order.charges.diagnostic.fee.toLocaleString()} paid & settled.`
                                    : 'Inspection only — no diagnostic fee was charged.'}
                            </span>
                        </div>
                    </div>
                </div>
            )}

            {/* Payment Received Highlight Banner */}
            {isOrderPaid && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                            <CheckCircle2 size={20} />
                        </div>
                        <div>
                            <p className="text-sm font-extrabold text-emerald-900">
                                Payment Received from Customer
                            </p>
                            <p className="text-xs text-emerald-700">
                                Method: {order.payment?.paymentMethod || 'ONLINE'}
                                {order.payment?.paidAt && ` • Paid on ${new Date(order.payment.paidAt).toLocaleString()}`}
                                {order.payment?.transactionReference && ` • Ref: ${order.payment.transactionReference}`}
                            </p>
                        </div>
                    </div>
                    <div className="text-left sm:text-right">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 block">
                            Amount Paid
                        </span>
                        <span className="text-lg font-black text-emerald-900">
                            ₹{(order.finalAmount || order.payment?.totalAmount || order.initialQuoteAmount || 0).toLocaleString()}
                        </span>
                    </div>
                </div>
            )}

            {/* LIFECYCLE SECTION 1: PHYSICAL DIAGNOSIS & IDENTIFIED ISSUES */}
            <div className="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                    <div className="flex items-center gap-2">
                        <Wrench size={18} className="text-blue-600" />
                        <h3 className="text-base font-bold text-gray-900">Step 1: Physical Diagnosis & Problems</h3>
                    </div>
                    {order.diagnosis?.completedAt && (
                        <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1">
                            <CheckCircle2 size={14} /> Diagnosis Recorded
                        </span>
                    )}
                </div>

                <div className="space-y-3">
                    <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Diagnosis Summary</label>
                        <textarea
                            value={diagnosisSummary}
                            onChange={(e) => setDiagnosisSummary(e.target.value)}
                            disabled={isEstimateSentOrLater}
                            placeholder="Describe findings upon inspection (e.g. Display digitizer faulty, liquid residue on board...)"
                            rows={3}
                            className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 text-xs outline-none focus:ring-2 focus:ring-blue-100 disabled:opacity-60 disabled:cursor-not-allowed"
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">
                            Identified Problems / Issues (These will appear on customer's service request)
                        </label>
                        <div className="space-y-2">
                            {identifiedIssues.map((issue, idx) => (
                                <div key={idx} className="flex items-center gap-2">
                                    <input
                                        type="text"
                                        value={issue}
                                        onChange={(e) => updateIssueField(idx, e.target.value)}
                                        disabled={isEstimateSentOrLater}
                                        placeholder={`Problem #${idx + 1} (e.g. Display replacement required)`}
                                        className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-100 disabled:opacity-60 disabled:cursor-not-allowed"
                                    />
                                    {identifiedIssues.length > 1 && !isEstimateSentOrLater && (
                                        <button
                                            type="button"
                                            onClick={() => removeIssueField(idx)}
                                            className="p-2 text-gray-400 hover:text-red-500 rounded-lg cursor-pointer"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    )}
                                </div>
                            ))}
                        </div>

                        {!isEstimateSentOrLater && (
                            <button
                                type="button"
                                onClick={addIssueField}
                                className="mt-2 text-xs font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1 cursor-pointer"
                            >
                                <Plus size={14} /> Add Another Problem
                            </button>
                        )}
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-2">
                        {isEstimateSentOrLater && (
                            <span className="text-[11px] font-medium text-gray-500">
                                Locked after updated bill estimate is sent
                            </span>
                        )}
                        <button
                            type="button"
                            onClick={handleSaveDiagnosis}
                            disabled={isSubmittingDiagnosis || isEstimateSentOrLater}
                            className="px-5 py-2 bg-gray-900 hover:bg-black text-white text-xs font-bold rounded-xl transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-gray-900"
                        >
                            {isSubmittingDiagnosis ? <RefreshCw size={13} className="animate-spin" /> : <Check size={13} />}
                            Save Diagnosis & Problems
                        </button>
                    </div>
                </div>
            </div>

            {/* LIFECYCLE SECTION 2: ITEMIZED REPAIR ESTIMATE ("UPDATED BILL & PRICE") */}
            <div className="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                    <div className="flex items-center gap-2">
                        <DollarSign size={18} className="text-emerald-600" />
                        <h3 className="text-base font-bold text-gray-900">Step 2: Submit Updated Bill & Price</h3>
                    </div>
                    {order.repairEstimate?.status && (
                        <div className="flex items-center gap-2">
                            <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                                order.repairEstimate.status === 'APPROVED'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : order.repairEstimate.status === 'REJECTED'
                                    ? 'bg-red-100 text-red-800'
                                    : 'bg-purple-100 text-purple-800'
                            }`}>
                                Customer Decision: {order.repairEstimate.status}
                            </span>
                        </div>
                    )}
                </div>

                {order.repairEstimate?.status === 'REJECTED' && order.repairEstimate.rejectionReason && (
                    <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-800 flex items-start gap-2">
                        <AlertCircle size={15} className="text-red-600 shrink-0 mt-0.5" />
                        <div>
                            <span className="font-bold">Customer declined the estimate:</span> "{order.repairEstimate.rejectionReason}"
                        </div>
                    </div>
                )}

                <div className="space-y-4">
                    {/* Line Items Table */}
                    <div className="space-y-2">
                        <div className="flex justify-between items-center">
                            <span className="text-xs font-bold text-gray-700">Parts / Component Line Items</span>
                            {!isEstimateSentOrLater && (
                                <button
                                    type="button"
                                    onClick={addEstimateItem}
                                    className="text-xs font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1 cursor-pointer"
                                >
                                    <Plus size={14} /> Add Line Item
                                </button>
                            )}
                        </div>

                        <div className="space-y-2">
                            {estimateItems.map((item, idx) => (
                                <div key={idx} className="flex items-center gap-2">
                                    <input
                                        type="text"
                                        value={item.title}
                                        onChange={(e) => updateEstimateItem(idx, 'title', e.target.value)}
                                        disabled={isEstimateSentOrLater}
                                        placeholder="Item Title (e.g. Original Screen, Battery Pack)"
                                        className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-100 disabled:opacity-60 disabled:cursor-not-allowed"
                                    />
                                    <div className="relative w-36">
                                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-xs">₹</span>
                                        <input
                                            type="number"
                                            value={item.amount || ''}
                                            onChange={(e) => updateEstimateItem(idx, 'amount', Number(e.target.value))}
                                            disabled={isEstimateSentOrLater}
                                            placeholder="Amount"
                                            className="w-full bg-gray-50 border border-gray-200 rounded-xl pl-7 pr-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-100 text-right font-semibold disabled:opacity-60 disabled:cursor-not-allowed"
                                        />
                                    </div>
                                    {estimateItems.length > 1 && !isEstimateSentOrLater && (
                                        <button
                                            type="button"
                                            onClick={() => removeEstimateItem(idx)}
                                            className="p-2 text-gray-400 hover:text-red-500 rounded-lg cursor-pointer"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Primary Amount Inputs: Total Parts & Labor */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-gray-100">
                        <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1">Total Parts Amount (₹)</label>
                            <input
                                type="number"
                                step="0.01"
                                value={partsCost || ''}
                                onChange={(e) => setPartsCost(Number(e.target.value))}
                                disabled={isEstimateSentOrLater}
                                placeholder="0.00"
                                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-100 font-semibold disabled:opacity-60 disabled:cursor-not-allowed"
                            />
                            <span className="text-[10px] text-gray-400 mt-0.5 block">
                                Total parts charge (enter directly without listing every small spare part)
                            </span>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1">Labour / Service Charge (₹)</label>
                            <input
                                type="number"
                                step="0.01"
                                value={laborCost || ''}
                                onChange={(e) => setLaborCost(Number(e.target.value))}
                                disabled={isEstimateSentOrLater}
                                placeholder="0.00"
                                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-100 font-semibold disabled:opacity-60 disabled:cursor-not-allowed"
                            />
                            <span className="text-[10px] text-gray-400 mt-0.5 block">
                                Labour, repair, and diagnostic charges
                            </span>
                        </div>
                    </div>

                    {/* Diagnostic Work Assessment (Inspection Only vs Diagnosis Performed) */}
                    <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <span className="text-xs font-extrabold text-gray-900 block">
                                    Diagnostic Work Assessment
                                </span>
                                <span className="text-[11px] text-gray-600">
                                    Specify whether detailed diagnostic troubleshooting was performed. This fee is snapshotted and applies only if the customer declines the repair estimate.
                                </span>
                            </div>
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white border border-indigo-200 text-indigo-800">
                                Default Configured: ₹{(
                                    order.charges?.diagnostic?.configuredFeeSnapshot ??
                                    (typeof order.providerId === 'object' && order.providerId?.defaultDiagnosticFee !== undefined
                                        ? Number(order.providerId.defaultDiagnosticFee)
                                        : Number(providerState?.defaultDiagnosticFee ?? 0))
                                ).toLocaleString()}
                            </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <button
                                type="button"
                                disabled={isEstimateSentOrLater}
                                onClick={() => setDiagnosticPerformed(false)}
                                className={`text-left p-3 rounded-xl border transition-all ${
                                    !diagnosticPerformed
                                        ? 'bg-white border-blue-600 ring-2 ring-blue-100 shadow-2xs'
                                        : 'bg-white/70 border-gray-200 hover:bg-white'
                                } ${isEstimateSentOrLater ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'}`}
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-gray-900">Option 1: Inspection Only</span>
                                    <span className="text-xs font-extrabold text-emerald-700">₹0 Fee</span>
                                </div>
                                <p className="text-[11px] text-gray-500 mt-1">
                                    Visual check or issue resolved during basic inspection. No detailed troubleshooting performed.
                                </p>
                            </button>

                            <button
                                type="button"
                                disabled={isEstimateSentOrLater}
                                onClick={() => {
                                    setDiagnosticPerformed(true);
                                    if (!diagnosticFee) {
                                        const fallbackDefault =
                                            typeof order.providerId === 'object' && order.providerId?.defaultDiagnosticFee !== undefined
                                                ? Number(order.providerId.defaultDiagnosticFee)
                                                : Number(providerState?.defaultDiagnosticFee ?? 0);
                                        setDiagnosticFee(fallbackDefault);
                                    }
                                }}
                                className={`text-left p-3 rounded-xl border transition-all ${
                                    diagnosticPerformed
                                        ? 'bg-white border-blue-600 ring-2 ring-blue-100 shadow-2xs'
                                        : 'bg-white/70 border-gray-200 hover:bg-white'
                                } ${isEstimateSentOrLater ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'}`}
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-bold text-gray-900">Option 2: Diagnosis Performed</span>
                                    <span className="text-xs font-extrabold text-blue-700">
                                        ₹{Number(diagnosticFee || 0).toLocaleString()}
                                    </span>
                                </div>
                                <p className="text-[11px] text-gray-500 mt-1">
                                    Detailed troubleshooting, testing, or fault isolation was performed. Requires work description.
                                </p>
                            </button>
                        </div>

                        {diagnosticPerformed && (
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Applicable Diagnostic Fee (₹)
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        step="1"
                                        value={diagnosticFee}
                                        onChange={(e) => setDiagnosticFee(Number(e.target.value))}
                                        disabled={isEstimateSentOrLater}
                                        className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-900 outline-none focus:ring-2 focus:ring-blue-100 disabled:opacity-60 disabled:cursor-not-allowed"
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                        Diagnostic Work Performed Description *
                                    </label>
                                    <textarea
                                        rows={2}
                                        value={diagnosticWorkDescription}
                                        onChange={(e) => setDiagnosticWorkDescription(e.target.value)}
                                        disabled={isEstimateSentOrLater}
                                        placeholder="Describe testing, voltage/board checks, or fault isolation performed..."
                                        className="w-full bg-white border border-gray-200 rounded-xl p-2.5 text-xs outline-none focus:ring-2 focus:ring-blue-100 disabled:opacity-60 disabled:cursor-not-allowed"
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                        <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1">Warranty Term</label>
                            <input
                                type="text"
                                value={warranty}
                                onChange={(e) => setWarranty(e.target.value)}
                                disabled={isEstimateSentOrLater}
                                placeholder="E.g. 90-day parts and labor warranty"
                                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-100 disabled:opacity-60 disabled:cursor-not-allowed"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1">Technician Notes for Customer (Optional)</label>
                            <input
                                type="text"
                                value={repairNotes}
                                onChange={(e) => setRepairNotes(e.target.value)}
                                disabled={isEstimateSentOrLater}
                                placeholder="E.g. Genuine OEM parts, 1 hour service turn-around time"
                                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-100 disabled:opacity-60 disabled:cursor-not-allowed"
                            />
                        </div>
                    </div>

                    {/* Commission & Payout Breakdown */}
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">Commission & Payout Breakdown</span>
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                                Category: {categoryCommission}%
                            </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                            <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                                <span className="text-slate-500 block text-[11px]">Parts Amount</span>
                                <span className="font-bold text-slate-900 text-sm">₹{partsTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                            <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                                <span className="text-slate-500 block text-[11px]">Labour Amount</span>
                                <span className="font-bold text-slate-900 text-sm">₹{(Number(laborCost) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                            <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                                <span className="text-slate-500 block text-[11px]">Total Estimate</span>
                                <span className="font-bold text-indigo-700 text-sm">₹{calculatedTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                        </div>

                        <div className="space-y-1.5 text-xs text-slate-600 pt-2 border-t border-dashed border-slate-200">
                            <div className="flex justify-between text-[11px] text-slate-500">
                                <span>Category Commission Rate:</span>
                                <span>{categoryCommission}%</span>
                            </div>
                            <div className="flex justify-between text-[11px] text-slate-500">
                                <span>Parts Commission Rate:</span>
                                <span>{partsCommissionRate}% (50% of category)</span>
                            </div>
                            <div className="flex justify-between text-[11px] text-slate-500">
                                <span>Labour Commission Rate:</span>
                                <span>{labourCommissionRate}% (100% of category)</span>
                            </div>
                            <div className="flex justify-between text-slate-700">
                                <span>Parts Commission:</span>
                                <span className="text-rose-600 font-medium">-₹{partsCommissionAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                            <div className="flex justify-between text-slate-700">
                                <span>Labour Commission:</span>
                                <span className="text-rose-600 font-medium">-₹{labourCommissionAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                            <div className="flex justify-between font-semibold text-rose-700 pt-1 border-t border-slate-200">
                                <span>Total AtHand Commission:</span>
                                <span>-₹{totalCommissionAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                        </div>

                        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 flex justify-between items-center text-emerald-900">
                            <div>
                                <span className="text-xs font-bold block">Expected Provider Earnings</span>
                                <span className="text-[10px] text-emerald-700">Will be credited to your provider wallet upon customer payment</span>
                            </div>
                            <span className="text-lg font-extrabold text-emerald-700">
                                ₹{expectedEarnings.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </span>
                        </div>
                    </div>

                    {/* Calculated Total Bar */}
                    <div className="bg-blue-50/70 p-3.5 rounded-xl border border-blue-100 flex justify-between items-center">
                        <div>
                            <span className="text-xs font-bold text-gray-700 block">Total Updated Quote:</span>
                            <span className="text-[11px] text-gray-500">
                                Initial Baseline: ₹{order.initialQuoteAmount?.toLocaleString()}
                                {calculatedTotal !== order.initialQuoteAmount && (
                                    <span className="text-blue-700 font-bold ml-1">
                                        ({calculatedTotal > order.initialQuoteAmount ? '+' : ''}₹{(calculatedTotal - order.initialQuoteAmount).toLocaleString()})
                                    </span>
                                )}
                            </span>
                        </div>
                        <span className="text-lg font-black text-blue-700">₹{calculatedTotal.toLocaleString()}</span>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-2">
                        {isEstimateSentOrLater && (
                            <span className="text-[11px] font-medium text-gray-500">
                                Updated bill estimate already sent to customer
                            </span>
                        )}
                        <button
                            type="button"
                            onClick={handleSaveEstimate}
                            disabled={isSubmittingEstimate || isEstimateSentOrLater}
                            className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-blue-600"
                        >
                            {isSubmittingEstimate ? <RefreshCw size={13} className="animate-spin" /> : <FileText size={14} />}
                            {isEstimateSentOrLater ? 'Updated Bill Sent' : 'Send Updated Bill to Customer'}
                        </button>
                    </div>
                </div>
            </div>

            {/* LIFECYCLE SECTION 3: REPAIR COMPLETION & WORK PROOF PHOTOS */}
            <div className="bg-white rounded-2xl p-6 border border-gray-200/80 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                    <div className="flex items-center gap-2">
                        <Camera size={18} className="text-purple-600" />
                        <h3 className="text-base font-bold text-gray-900">Step 3: Work Completion & Proof</h3>
                    </div>
                    {isRepairCompleted && (
                        <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1">
                            <CheckCircle2 size={14} /> Completed
                        </span>
                    )}
                </div>

                <div className="space-y-4">
                    <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Completion Notes</label>
                        <textarea
                            value={completionNotes}
                            onChange={(e) => setCompletionNotes(e.target.value)}
                            disabled={isRepairCompleted}
                            placeholder="E.g. Screen replaced, adhesive cured, tested touch response and battery health..."
                            rows={2}
                            className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 text-xs outline-none focus:ring-2 focus:ring-blue-100 disabled:opacity-60 disabled:cursor-not-allowed"
                        />
                    </div>

                    <div>
                        <div className="flex justify-between items-center mb-2">
                            <label className="block text-xs font-semibold text-gray-700">Proof of Work Photos</label>
                            {!isRepairCompleted && (
                                <label className="text-xs font-semibold text-blue-600 hover:text-blue-800 cursor-pointer flex items-center gap-1">
                                    <Plus size={14} className={isUploadingPhoto ? 'animate-spin' : ''} />
                                    {isUploadingPhoto ? 'Uploading...' : 'Upload New Photo'}
                                    <input
                                        type="file"
                                        accept="image/*"
                                        onChange={handleUploadProofPhoto}
                                        className="hidden"
                                    />
                                </label>
                            )}
                        </div>

                        {workProofPhotos.length === 0 ? (
                            <p className="text-xs text-gray-400 italic">No proof photos uploaded yet. Upload before completing repair.</p>
                        ) : (
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                {workProofPhotos.map((photo, idx) => (
                                    <div key={idx} className="space-y-1 bg-gray-50 p-2 rounded-xl border border-gray-200">
                                        <div
                                            className="aspect-video rounded-lg overflow-hidden bg-gray-200 cursor-pointer group relative"
                                            onClick={() => setActiveImagePreview(photo.url)}
                                        >
                                            <PresignedImage src={photo.url} alt={photo.caption} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                                            <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                                                <ZoomIn size={16} />
                                            </div>
                                        </div>
                                        <input
                                            type="text"
                                            value={photo.caption}
                                            disabled={isRepairCompleted}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                setWorkProofPhotos(prev => {
                                                    const next = [...prev];
                                                    next[idx] = { ...next[idx], caption: val };
                                                    return next;
                                                });
                                            }}
                                            placeholder="Caption (e.g. Strip Changed)"
                                            className="w-full bg-white border border-gray-200 rounded-md px-2 py-1 text-[11px] outline-none disabled:opacity-60 disabled:cursor-not-allowed"
                                        />
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-2">
                        {isRepairCompleted && (
                            <span className="text-[11px] font-medium text-gray-500">
                                {isOrderPaid ? 'Order completed and paid' : 'Repair completed — awaiting customer payment'}
                            </span>
                        )}
                        <button
                            type="button"
                            onClick={handleCompleteRepair}
                            disabled={isSubmittingCompletion || isRepairCompleted}
                            className="px-6 py-2.5 bg-black hover:bg-gray-800 text-white text-xs font-bold rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-black"
                        >
                            {isSubmittingCompletion ? <RefreshCw size={13} className="animate-spin" /> : <CheckCircle2 size={14} />}
                            {isRepairCompleted ? 'Repair Completed' : 'Complete Repair & Request Payment'}
                        </button>
                    </div>
                </div>
            </div>

            {/* LIFECYCLE SECTION 4: PAYMENT & CUSTOMER REVIEW */}
            {normalizedStatus === 'WAITING_FOR_PAYMENT' && !isOrderPaid && (
                <div className="bg-amber-50/80 rounded-2xl p-5 border border-amber-200 shadow-2xs flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <AlertCircle size={18} className="text-amber-600 shrink-0" />
                        <div>
                            <p className="text-xs font-extrabold text-amber-900 uppercase tracking-wider">
                                Awaiting Customer Payment
                            </p>
                            <p className="text-xs text-amber-800 mt-0.5">
                                Payment status will update automatically as soon as the customer completes payment.
                            </p>
                        </div>
                    </div>
                    <span className="text-sm font-black text-amber-900 shrink-0">
                        ₹{(order.finalAmount || order.initialQuoteAmount || 0).toLocaleString()} Due
                    </span>
                </div>
            )}

            {isOrderPaid && (
                <div className="bg-emerald-50/80 rounded-2xl p-6 border border-emerald-200 shadow-2xs space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-emerald-800 uppercase tracking-wider flex items-center gap-1.5">
                            <CheckCircle2 size={16} /> Payment Received • Service Closed
                        </span>
                        <span className="text-sm font-black text-emerald-900">
                            ₹{(order.finalAmount || order.payment?.totalAmount || order.initialQuoteAmount || 0).toLocaleString()} (PAID)
                        </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-white/80 rounded-xl p-3 border border-emerald-100">
                        <div>
                            <span className="text-gray-500 block text-[11px]">Payment Method</span>
                            <span className="font-bold text-gray-900">{order.payment?.paymentMethod || 'ONLINE'}</span>
                        </div>
                        <div>
                            <span className="text-gray-500 block text-[11px]">Paid At</span>
                            <span className="font-semibold text-gray-900">
                                {order.payment?.paidAt ? new Date(order.payment.paidAt).toLocaleString() : 'Confirmed'}
                            </span>
                        </div>
                        <div>
                            <span className="text-gray-500 block text-[11px]">Transaction Ref</span>
                            <span className="font-mono font-semibold text-gray-800">
                                {order.payment?.transactionReference || 'Recorded'}
                            </span>
                        </div>
                    </div>

                    {order.review?.rating && (
                        <div className="pt-2 border-t border-emerald-100 space-y-1.5">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-semibold text-emerald-900">Customer Rating:</span>
                                <div className="flex items-center gap-1 text-amber-500">
                                    {[1, 2, 3, 4, 5].map((s) => (
                                        <Star
                                            key={s}
                                            size={14}
                                            className={s <= order.review!.rating ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}
                                        />
                                    ))}
                                    <span className="text-xs font-bold text-gray-700 ml-1">({order.review.rating}/5)</span>
                                </div>
                            </div>
                            {order.review.comment && (
                                <p className="text-xs text-gray-700 italic bg-white/70 rounded-lg px-3 py-2 border border-emerald-100">
                                    "{order.review.comment}"
                                </p>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* Fullscreen Image Preview Modal */}
            {activeImagePreview && (
                <div
                    className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 cursor-pointer"
                    onClick={() => setActiveImagePreview(null)}
                >
                    <div className="relative max-w-4xl max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
                        <div className="rounded-2xl overflow-hidden shadow-2xl bg-black/40">
                            <PresignedImage src={activeImagePreview} alt="Enlarged preview" className="max-w-full max-h-[85vh] object-contain rounded-2xl" />
                        </div>
                        <p className="text-center text-white/80 text-xs mt-2 cursor-pointer" onClick={() => setActiveImagePreview(null)}>Click anywhere to close</p>
                    </div>
                </div>
            )}

            {orderDbId && (
                <>
                    <ChatDrawer
                        isOpen={isChatOpen}
                        onClose={() => setIsChatOpen(false)}
                        contextType="ORDER"
                        contextId={orderDbId}
                        title={order.customerId?.name || 'Customer'}
                        subtitle={`Order #${order.orderNumber}`}
                    />
                    <CreateTicketModal
                        isOpen={isRaiseTicketOpen}
                        onClose={() => setIsRaiseTicketOpen(false)}
                        reporterRole="PROVIDER"
                        defaultCategory="ORDER"
                        defaultReferenceId={orderDbId}
                        defaultSubject={`Dispute / Support for Order #${order.orderNumber}`}
                        onCreated={(ticket) => navigate(`/provider/dashboard/tickets/${ticket.id}`)}
                    />
                </>
            )}
        </div>
    );
}
