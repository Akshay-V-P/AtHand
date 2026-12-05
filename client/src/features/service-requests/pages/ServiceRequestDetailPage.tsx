import { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { serviceRequestApi } from '../api/serviceRequestApi';
import { orderApi } from '@/features/orders/api/orderApi';
import type { ServiceRequest, Quote } from '../dtos/ServiceRequestDTOs';
import type { Order, OrderStatus } from '@/features/orders/dtos/OrderDTOs';
import {
    ArrowLeft,
    Clock,
    MapPin,
    AlertCircle,
    RefreshCw,
    XCircle,
    CheckCircle,
    Calendar,
    ChevronDown,
    ChevronUp,
    ShieldCheck,
    Wrench,
    Sparkles,
    Image as ImageIcon,
    ZoomIn,
    Home,
    Phone,
    MessageSquare,
    Check,
    Star,
    Download,
    AlertTriangle,
    CreditCard,
    DollarSign,
    CheckCircle2,
    RotateCcw,
    Wallet
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useCustomerWallet, walletQueryKeys } from '@/features/wallet/hooks/useWallet';
import toast from 'react-hot-toast';
import { resolveMultipleDisplayUrls } from '@/services/imageService';
import PresignedImage from '@/shared/components/PresignedImage';
import { Modal } from "@/shared/components/Modal";
import { useAppSelector } from '@/hooks/storeHook';
import { useRealtimeEvents } from '@/shared/hooks/useRealtimeEvents';
import { paymentApi } from '@/features/payment/api/paymentApi';
import { loadRazorpayScript } from '@/features/payment/utils/loadRazorpay';
import type { RazorpayCheckoutOptions } from '@/features/payment/dtos/PaymentDTOs';
import { ChatDrawer, useChatSummary } from '@/features/chat';
import { CreateTicketModal } from '@/features/tickets';

// Format relative time (e.g. "2h ago", "1d ago")
const formatTimeAgo = (dateString: string | Date | undefined): string => {
    if (!dateString) return '';
    const now = new Date();
    const past = new Date(dateString);
    const diffInMs = now.getTime() - past.getTime();
    const diffInSeconds = Math.max(0, Math.floor(diffInMs / 1000));
    const diffInMinutes = Math.floor(diffInSeconds / 60);
    const diffInHours = Math.floor(diffInMinutes / 60);
    const diffInDays = Math.floor(diffInHours / 24);

    if (diffInDays > 7) {
        return past.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
    if (diffInDays > 0) {
        return `${diffInDays}d ago`;
    }
    if (diffInHours > 0) {
        return `${diffInHours}h ago`;
    }
    if (diffInMinutes > 0) {
        return `${diffInMinutes}m ago`;
    }
    return 'Just now';
};

// Map repair time codes to human-readable strings
const formatRepairDuration = (duration: string | undefined): string => {
    if (!duration) return 'Flexible';
    const mapping: Record<string, string> = {
        '1_hour': 'Within 1 hour',
        '2_hours': '1 - 2 hours',
        'half_day': 'Half day (4 hrs)',
        'full_day': 'Full day (8 hrs)',
        'multi_day': '2 - 3 days'
    };
    return mapping[duration] || duration;
};

const getOrderStatusBadgeClass = (status: OrderStatus | string) => {
    switch (status) {
        case 'REQUESTED':
        case 'TRAVEL_FEE_PENDING':
        case 'pending':
            return 'bg-amber-100 text-amber-800';
        case 'ACCEPTED':
        case 'scheduled':
            return 'bg-blue-100 text-blue-800';
        case 'IN_PROGRESS':
        case 'repair_in_progress':
            return 'bg-cyan-100 text-cyan-800';
        case 'DIAGNOSTIC_FEE_PENDING':
            return 'bg-orange-100 text-orange-800';
        case 'AWAITING_CUSTOMER':
        case 'estimate_pending_approval':
        case 'waiting_for_payment':
            return 'bg-purple-100 text-purple-800';
        case 'COMPLETED':
        case 'completed':
            return 'bg-emerald-100 text-emerald-800';
        case 'CANCELLED':
        case 'cancelled':
        case 'CLOSED_WITHOUT_REPAIR':
        case 'closed_without_repair':
            return 'bg-rose-100 text-rose-800';
        default:
            return 'bg-gray-100 text-gray-800';
    }
};

const formatOrderStatus = (status: OrderStatus | string) => {
    switch (status) {
        case 'REQUESTED':
            return 'Requested';
        case 'TRAVEL_FEE_PENDING':
            return 'Travel Fee Pending';
        case 'ACCEPTED':
            return 'Accepted';
        case 'IN_PROGRESS':
            return 'In Progress';
        case 'DIAGNOSTIC_FEE_PENDING':
            return 'Diagnostic Fee Pending';
        case 'AWAITING_CUSTOMER':
            return 'Awaiting Customer';
        case 'COMPLETED':
            return 'Completed';
        case 'CLOSED_WITHOUT_REPAIR':
            return 'Closed Without Repair';
        case 'CANCELLED':
            return 'Cancelled';
        default:
            return String(status).replace(/_/g, ' ');
    }
};

// Generate initials for avatar fallback
const getInitials = (name: string | undefined): string => {
    if (!name) return 'PR';
    return name
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map(n => n[0].toUpperCase())
        .join('');
};

const ServiceRequestDetailPage = () => {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const location = useLocation();
    const backTarget = (location.state as { from?: string } | null)?.from || '/service-requests';
    const user = useAppSelector((state) => state.auth.user);

    // Data States
    const [request, setRequest] = useState<ServiceRequest | null>(null);
    const [order, setOrder] = useState<Order | null>(null);
    const [quotes, setQuotes] = useState<Quote[]>([]);
    const [mediaUrls, setMediaUrls] = useState<string[]>([]);
    const [activeImageIndex, setActiveImageIndex] = useState(0);

    // UI Loading & Modal States
    const [isLoading, setIsLoading] = useState(true);
    const [isImagePreviewOpen, setIsImagePreviewOpen] = useState(false);
    const [isCancelling, setIsCancelling] = useState(false);
    const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
    const [isChatOpen, setIsChatOpen] = useState(false);
    const [isRaiseTicketOpen, setIsRaiseTicketOpen] = useState(false);

    const orderDbId = order?.id || order?._id;
    const { unreadCount: orderChatUnreadCount } = useChatSummary(
        'ORDER',
        orderDbId,
        Boolean(orderDbId)
    );

    // Quote Acceptance States
    const [isAcceptModalOpen, setIsAcceptModalOpen] = useState(false);
    const [selectedQuoteId, setSelectedQuoteId] = useState<string | null>(null);
    const [appointmentDate, setAppointmentDate] = useState<string>('');
    const [timeSlot, setTimeSlot] = useState<string>('10:00 AM - 12:00 PM');
    const [accessInstructions, setAccessInstructions] = useState<string>('');
    const [bookingPaymentMethod, setBookingPaymentMethod] = useState<'ONLINE' | 'WALLET'>('ONLINE');
    const [isAccepting, setIsAccepting] = useState(false);
    const [expandedQuotes, setExpandedQuotes] = useState<Record<string, boolean>>({});

    // Estimate Decision States
    const [isDeclineModalOpen, setIsDeclineModalOpen] = useState(false);
    const [declineReason, setDeclineReason] = useState('');
    const [isSubmittingDecision, setIsSubmittingDecision] = useState(false);

    // Payment States
    const queryClient = useQueryClient();
    const { data: customerWallet } = useCustomerWallet();
    const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
    const [paymentMethod, setPaymentMethod] = useState<'ONLINE' | 'UPI' | 'CASH' | 'WALLET'>('ONLINE');
    const [isPaying, setIsPaying] = useState(false);
    const [paymentFailure, setPaymentFailure] = useState<{
        hasFailed: boolean;
        reason: string;
        code?: string;
        failedAt?: Date;
    } | null>(null);

    // Review States
    const [userRating, setUserRating] = useState<number>(5);
    const [hoverRating, setHoverRating] = useState<number>(0);
    const [reviewComment, setReviewComment] = useState<string>('');
    const [isSubmittingReview, setIsSubmittingReview] = useState(false);

    // Fetch Request, Order & Quotes
    const loadDetails = async (silent = false) => {
        if (!id) return;
        try {
            if (!silent) setIsLoading(true);
            const reqRes = await serviceRequestApi.getRequest(id);
            if (reqRes.data.success) {
                const reqData = reqRes.data.data;
                setRequest(reqData);

                // Fetch media URLs
                if (!silent && reqData.media && reqData.media.length > 0) {
                    try {
                        const urls = await resolveMultipleDisplayUrls(reqData.media);
                        setMediaUrls(urls);
                    } catch (mediaError) {
                        console.error('Failed to fetch image URLs', mediaError);
                    }
                }

                // Check if an order already exists for this service request
                try {
                    const orderRes = await orderApi.getOrderByRequestId(id);
                    if (orderRes.data.success && orderRes.data.data) {
                        const fetchedOrder = orderRes.data.data;
                        setOrder(fetchedOrder);

                        // Check if latest payment attempt for the active charge purpose failed
                        const orderDbId = fetchedOrder.id || fetchedOrder._id;
                        const normalizedOrderStatus = String(fetchedOrder.status || '').toUpperCase();
                        const activePurpose =
                            normalizedOrderStatus === 'TRAVEL_FEE_PENDING'
                                ? 'TRAVEL_FEE'
                                : normalizedOrderStatus === 'DIAGNOSTIC_FEE_PENDING'
                                ? 'DIAGNOSTIC_FEE'
                                : normalizedOrderStatus === 'WAITING_FOR_PAYMENT'
                                ? 'ORDER_PAYMENT'
                                : null;

                        if (orderDbId && activePurpose) {
                            try {
                                const payRes = await paymentApi.getPaymentsByOrder(orderDbId);
                                if (payRes.data.success && Array.isArray(payRes.data.data) && payRes.data.data.length > 0) {
                                    const filtered = payRes.data.data.filter(
                                        (p: any) => (p.purpose || 'ORDER_PAYMENT') === activePurpose
                                    );
                                    const sorted = [...filtered].sort((a: any, b: any) =>
                                        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
                                    );
                                    const latest = sorted[0];
                                    if (latest?.status === 'FAILED') {
                                        setPaymentFailure({
                                            hasFailed: true,
                                            reason: latest.failureReason || 'Previous payment attempt was declined or failed',
                                            failedAt: new Date(latest.updatedAt || latest.createdAt),
                                        });
                                    } else {
                                        setPaymentFailure(null);
                                    }
                                } else {
                                    setPaymentFailure(null);
                                }
                            } catch {
                                // Non-blocking if payment history lookup fails
                            }
                        } else {
                            setPaymentFailure(null);
                        }
                    } else {
                        setOrder(null);
                    }
                } catch (orderErr) {
                    // Order might not exist yet if request is still OPEN/QUOTING
                    setOrder(null);
                }

                // If no order yet, load quotes
                try {
                    const quotesRes = await serviceRequestApi.getQuotesByRequestId(id);
                    if (quotesRes.data.success) {
                        setQuotes(quotesRes.data.data);
                    }
                } catch (quotesErr) {
                    console.error('Failed to load quotes', quotesErr);
                }
            }
        } catch (error: any) {
            if (!silent) {
                toast.error(error.message || 'Failed to fetch request details');
                navigate(backTarget);
            }
        } finally {
            if (!silent) setIsLoading(false);
        }
    };

    useEffect(() => {
        loadDetails();
    }, [id]);

    useRealtimeEvents(
        ['service-request:sync', 'quote:sync', 'order:sync'],
        (payload) => {
            const currentOrderId = order?.id || order?._id;
            const matchesRequest = payload.requestId && payload.requestId === id;
            const matchesOrder = payload.orderId && currentOrderId && payload.orderId === currentOrderId;

            if (matchesRequest || matchesOrder) {
                void loadDetails(true);
                if (payload.status === 'COMPLETED') {
                    void queryClient.invalidateQueries({ queryKey: walletQueryKeys.all });
                }
            }
        },
        () => {
            void loadDetails(true);
        },
        Boolean(id)
    );

    const toggleQuoteExpand = (quoteId: string) => {
        setExpandedQuotes(prev => ({
            ...prev,
            [quoteId]: !prev[quoteId]
        }));
    };

    // Cancel Request
    const executeCancel = async () => {
        if (!id) return;
        try {
            setIsCancelling(true);
            const response = await serviceRequestApi.cancelRequest(id);
            if (response.data.success) {
                toast.success('Request cancelled successfully');
                setRequest(response.data.data);
                setIsCancelModalOpen(false);
            }
        } catch (error: any) {
            toast.error(error.response?.data?.message || 'Failed to cancel request');
        } finally {
            setIsCancelling(false);
        }
    };

    // Accept Quote & Create Order
    const executeAcceptQuote = async () => {
        if (!selectedQuoteId) return;
        try {
            setIsAccepting(true);
            const response = await orderApi.acceptQuote({
                quoteId: selectedQuoteId,
                appointmentDate: appointmentDate || (request?.preferredDate ? new Date(request.preferredDate).toISOString() : undefined),
                timeSlot: timeSlot || request?.preferredTimeSlot,
                accessInstructions
            });

            if (response.data.success) {
                const createdOrder = response.data.data;
                setIsAcceptModalOpen(false);
                setOrder(createdOrder);

                const createdOrderId = createdOrder.id || createdOrder._id;
                if (createdOrder.status === 'TRAVEL_FEE_PENDING' && createdOrderId) {
                    toast.success('Order created! Completing onsite travel fee payment...');
                    await loadDetails(true);
                    await handleOrderChargePayment(
                        createdOrderId,
                        'TRAVEL_FEE',
                        bookingPaymentMethod,
                        createdOrder.orderNumber
                    );
                } else {
                    toast.success('Quote accepted! Order created.');
                    await loadDetails();
                }
            }
        } catch (error: any) {
            toast.error(error.response?.data?.message || 'Failed to accept quote');
        } finally {
            setIsAccepting(false);
        }
    };

    // Customer Decision on Repair Estimate (Approve / Decline)
    const handleEstimateDecision = async (action: 'APPROVE' | 'DECLINE') => {
        if (!order?.id && !order?._id) return;
        const orderId = order.id || order._id!;
        try {
            setIsSubmittingDecision(true);
            const res = await orderApi.submitEstimateDecision(orderId, {
                action,
                reason: action === 'DECLINE' ? declineReason : undefined,
                decision: action === 'APPROVE' ? 'APPROVED' : 'REJECTED',
                rejectionReason: action === 'DECLINE' ? declineReason : undefined
            });
            if (res.data.success) {
                const updatedOrder = res.data.data;
                if (action === 'APPROVE') {
                    toast.success('Repair estimate approved!');
                } else if (updatedOrder.status === 'DIAGNOSTIC_FEE_PENDING') {
                    toast.success('Estimate declined. Please pay the diagnostic fee to close this order.');
                } else {
                    toast.success('Repair declined. Service closed without repair.');
                }
                setIsDeclineModalOpen(false);
                setOrder(updatedOrder);
                await loadDetails();
            }
        } catch (error: any) {
            toast.error(error.response?.data?.message || 'Failed to process decision');
        } finally {
            setIsSubmittingDecision(false);
        }
    };

    // Unified Charge Payment Flow (TRAVEL_FEE, DIAGNOSTIC_FEE, ORDER_PAYMENT)
    const handleOrderChargePayment = async (
        targetOrderId: string,
        purpose: 'TRAVEL_FEE' | 'DIAGNOSTIC_FEE' | 'ORDER_PAYMENT',
        activeMethod: 'ONLINE' | 'UPI' | 'CASH' | 'WALLET',
        orderNumberLabel?: string
    ) => {
        if (isPaying) return;

        // Wallet payment
        if (activeMethod === 'WALLET') {
            try {
                setIsPaying(true);
                toast.loading('Processing payment via AtHand Wallet...', { id: 'wallet-pay' });
                const res = await paymentApi.payWithWallet(targetOrderId, purpose);
                toast.dismiss('wallet-pay');
                if (res.data.success) {
                    const successMsg =
                        purpose === 'TRAVEL_FEE'
                            ? 'Onsite travel fee paid! Booking confirmed.'
                            : purpose === 'DIAGNOSTIC_FEE'
                            ? 'Diagnostic fee paid. Order closed without repair.'
                            : 'Paid successfully using your AtHand Wallet!';
                    toast.success(successMsg);
                    setPaymentFailure(null);
                    setIsPaymentModalOpen(false);
                    queryClient.invalidateQueries({ queryKey: walletQueryKeys.customer() });
                    await loadDetails();
                }
            } catch (error: any) {
                toast.dismiss('wallet-pay');
                const errMsg = error.response?.data?.message || 'Failed to process payment from wallet';
                toast.error(errMsg);
                setPaymentFailure({
                    hasFailed: true,
                    reason: errMsg,
                    failedAt: new Date(),
                });
            } finally {
                setIsPaying(false);
            }
            return;
        }

        // Cash on Delivery (repair completion only)
        if (activeMethod === 'CASH') {
            if (purpose !== 'ORDER_PAYMENT') {
                toast.error('Please pay this fee online via Razorpay or AtHand Wallet');
                return;
            }
            try {
                setIsPaying(true);
                const res = await orderApi.processPayment(targetOrderId, { paymentMethod: 'CASH' });
                if (res.data.success) {
                    toast.success('Cash payment option confirmed! Order updated.');
                    setPaymentFailure(null);
                    setIsPaymentModalOpen(false);
                    setOrder(res.data.data);
                    await loadDetails();
                }
            } catch (error: any) {
                const errMsg = error.response?.data?.message || 'Failed to process payment';
                toast.error(errMsg);
                setPaymentFailure({
                    hasFailed: true,
                    reason: errMsg,
                    failedAt: new Date(),
                });
            } finally {
                setIsPaying(false);
            }
            return;
        }

        // Razorpay Online / UPI Gateway Checkout
        try {
            setIsPaying(true);

            const isLoaded = await loadRazorpayScript();
            if (!isLoaded) {
                const failMsg = 'Unable to load payment gateway. Please check your internet connection and try again.';
                toast.error(failMsg);
                setPaymentFailure({
                    hasFailed: true,
                    reason: failMsg,
                    failedAt: new Date(),
                });
                setIsPaying(false);
                return;
            }

            toast.loading('Initiating secure payment...', { id: 'payment-init' });
            const initRes = await paymentApi.initiatePayment({
                purpose,
                referenceId: targetOrderId,
            });

            if (!initRes.data.success || !initRes.data.data) {
                throw new Error(initRes.data.message || 'Payment initiation failed');
            }

            const checkoutData = initRes.data.data;
            toast.dismiss('payment-init');

            const descLabel =
                purpose === 'TRAVEL_FEE'
                    ? `Onsite Travel Fee for Order #${orderNumberLabel || ''}`
                    : purpose === 'DIAGNOSTIC_FEE'
                    ? `Diagnostic Fee for Order #${orderNumberLabel || ''}`
                    : `Payment for Order #${orderNumberLabel || ''}`;

            const options: RazorpayCheckoutOptions = {
                key: checkoutData.keyId || (import.meta.env.VITE_RAZORPAY_KEY_ID as string) || '',
                amount: checkoutData.amountInPaise,
                currency: checkoutData.currency || 'INR',
                name: 'AtHand Repair Services',
                description: descLabel,
                order_id: checkoutData.razorpayOrderId,
                prefill: {
                    name: user?.name || undefined,
                    email: user?.email || undefined,
                    contact: user?.phone || undefined,
                },
                theme: {
                    color: '#2563EB',
                },
                modal: {
                    ondismiss: () => {
                        setIsPaying(false);
                        toast('Payment window closed');
                        setPaymentFailure(prev => prev?.hasFailed ? prev : {
                            hasFailed: true,
                            reason: 'Payment window was closed before transaction was completed.',
                            failedAt: new Date(),
                        });
                    },
                },
                handler: async (response) => {
                    try {
                        setIsPaying(true);
                        toast.loading('Verifying payment signature with server...', { id: 'verify-payment' });
                        const verifyRes = await paymentApi.verifyPayment({
                            razorpayOrderId: response.razorpay_order_id,
                            razorpayPaymentId: response.razorpay_payment_id,
                            razorpaySignature: response.razorpay_signature,
                        });

                        if (verifyRes.data.success) {
                            const doneMsg =
                                purpose === 'TRAVEL_FEE'
                                    ? 'Travel fee verified! Onsite booking confirmed.'
                                    : purpose === 'DIAGNOSTIC_FEE'
                                    ? 'Diagnostic fee verified! Order closed without repair.'
                                    : 'Payment verified successfully! Repair order completed.';
                            toast.success(doneMsg, { id: 'verify-payment' });
                            setPaymentFailure(null);
                            setIsPaymentModalOpen(false);
                            await loadDetails();
                        } else {
                            const failMsg = verifyRes.data.message || 'Payment verification failed';
                            toast.error(failMsg, { id: 'verify-payment' });
                            setPaymentFailure({
                                hasFailed: true,
                                reason: failMsg,
                                failedAt: new Date(),
                            });
                        }
                    } catch (verifyError: any) {
                        const failMsg = verifyError.response?.data?.message || verifyError.message || 'Payment verification failed';
                        toast.error(failMsg, { id: 'verify-payment' });
                        setPaymentFailure({
                            hasFailed: true,
                            reason: failMsg,
                            failedAt: new Date(),
                        });
                    } finally {
                        setIsPaying(false);
                    }
                },
            };

            const rzp = new window.Razorpay(options);
            rzp.on('payment.failed', function (resp: any) {
                setIsPaying(false);
                const desc = resp.error?.description || resp.error?.reason || 'Payment was declined or cancelled';
                toast.error(desc);
                setPaymentFailure({
                    hasFailed: true,
                    reason: desc,
                    code: resp.error?.code,
                    failedAt: new Date(),
                });

                paymentApi.reportPaymentFailure({
                    razorpayOrderId: resp.error?.metadata?.order_id || checkoutData.razorpayOrderId,
                    razorpayPaymentId: resp.error?.metadata?.payment_id,
                    reason: desc,
                    code: resp.error?.code,
                }).catch(() => {});
            });
            rzp.open();
        } catch (error: any) {
            toast.dismiss('payment-init');
            const errDesc = error.response?.data?.message || error.message || 'Failed to initiate payment';
            toast.error(errDesc);
            setPaymentFailure({
                hasFailed: true,
                reason: errDesc,
                failedAt: new Date(),
            });
            setIsPaying(false);
        }
    };

    // Process Payment (Repair Bill)
    const handleProcessPayment = async (overrideMethod?: 'ONLINE' | 'UPI' | 'CASH' | 'WALLET') => {
        if (!order?.id && !order?._id) return;
        const orderId = order.id || order._id!;
        const activeMethod = overrideMethod || paymentMethod;
        await handleOrderChargePayment(orderId, 'ORDER_PAYMENT', activeMethod, order.orderNumber);
    };

    // Retry Razorpay Online Payment directly
    const handleRetryRazorpayPayment = async () => {
        setIsPaymentModalOpen(false);
        setPaymentMethod('ONLINE');
        await handleProcessPayment('ONLINE');
    };

    // Submit Review
    const handleSubmitReview = async () => {
        if (!order?.id && !order?._id) return;
        const orderId = order.id || order._id!;
        try {
            setIsSubmittingReview(true);
            const res = await orderApi.submitReview(orderId, {
                rating: userRating,
                comment: reviewComment
            });
            if (res.data.success) {
                toast.success('Thank you for your review!');
                setOrder(res.data.data);
                await loadDetails();
            }
        } catch (error: any) {
            toast.error(error.response?.data?.message || 'Failed to submit review');
        } finally {
            setIsSubmittingReview(false);
        }
    };

    // Download Invoice
    const handleDownloadInvoice = () => {
        if (!order) return;
        const printWindow = window.open('', '_blank');
        if (!printWindow) {
            toast.error('Pop-up blocked. Please allow pop-ups to download invoice.');
            return;
        }

        const itemsHtml = (order.repairEstimate?.items || []).map(item => `
            <tr>
                <td style="padding: 10px; border-bottom: 1px solid #eee;">${item.title}</td>
                <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: right;">₹${item.amount.toLocaleString()}</td>
            </tr>
        `).join('') || `
            <tr>
                <td style="padding: 10px; border-bottom: 1px solid #eee;">Service Fee</td>
                <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: right;">₹${(order.finalAmount || order.initialQuoteAmount).toLocaleString()}</td>
            </tr>
        `;

        printWindow.document.write(`
            <html>
                <head>
                    <title>Invoice - ${order.orderNumber}</title>
                    <style>
                        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 40px; color: #111; }
                        .header { display: flex; justify-content: space-between; border-bottom: 2px solid #333; padding-bottom: 20px; }
                        .title { font-size: 28px; font-weight: 800; }
                        .invoice-num { font-size: 16px; color: #666; margin-top: 4px; }
                        .paid-badge { display: inline-block; padding: 6px 14px; background: #e6f9ed; color: #047857; font-weight: 800; border-radius: 6px; border: 2px solid #059669; }
                        table { width: 100%; border-collapse: collapse; margin-top: 30px; }
                        th { text-align: left; padding: 12px 10px; border-bottom: 2px solid #ddd; background: #f8fafc; }
                        .total-row { font-size: 18px; font-weight: bold; }
                        .footer { margin-top: 50px; text-align: center; color: #888; font-size: 13px; }
                    </style>
                </head>
                <body>
                    <div class="header">
                        <div>
                            <div class="title">ATHAND SERVICE INVOICE</div>
                            <div class="invoice-num">Order: #${order.orderNumber}</div>
                            <div style="margin-top: 10px; font-size: 14px;">Date: ${new Date().toLocaleDateString()}</div>
                        </div>
                        <div style="text-align: right;">
                            <div class="paid-badge">PAID</div>
                            <div style="margin-top: 10px; font-size: 14px;">Service Mode: ${order.serviceMode || 'ONSITE'}</div>
                        </div>
                    </div>

                    <table>
                        <thead>
                            <tr>
                                <th>Item / Description</th>
                                <th style="text-align: right;">Amount (INR)</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${itemsHtml}
                            <tr class="total-row">
                                <td style="padding: 16px 10px;">Total Paid</td>
                                <td style="padding: 16px 10px; text-align: right; color: #1d4ed8;">₹${(order.finalAmount || order.payment?.totalAmount || order.initialQuoteAmount).toLocaleString()}</td>
                            </tr>
                        </tbody>
                    </table>

                    <div class="footer">
                        <p>Thank you for choosing AtHand Verified Services!</p>
                        <p>For any queries, please raise a support ticket quoting your order number.</p>
                    </div>
                    <script>window.print();</script>
                </body>
            </html>
        `);
        printWindow.document.close();
    };

    if (isLoading) {
        return (
            <div className="flex justify-center items-center min-h-[70vh]">
                <div className="flex flex-col items-center gap-3">
                    <div className="w-10 h-10 border-3 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                    <p className="text-sm font-medium text-gray-600">Loading service details...</p>
                </div>
            </div>
        );
    }

    if (!request) return null;

    const canCancel = !order && (request.status === 'OPEN' || request.status === 'QUOTING');
    const selectedQuote = quotes.find(q => q.id === selectedQuoteId);
    const activePhoto = mediaUrls[activeImageIndex] || mediaUrls[0];

    // Determine current order state matching backend OrderStatus & WorkStage
    const isOnsiteRequest =
        request.serviceMode === 'ONSITE' || (!request.serviceMode && request.onSite === true);

    const isTravelFeePending =
        order?.status === 'TRAVEL_FEE_PENDING' ||
        (Boolean(order?.charges?.travel?.applicable) && order?.charges?.travel?.paymentStatus !== 'PAID');

    const isDiagnosticFeePending =
        order?.status === 'DIAGNOSTIC_FEE_PENDING';

    const isWaitingForBillApproval =
        !isTravelFeePending &&
        !isDiagnosticFeePending &&
        (order?.repairEstimate?.status === 'PENDING' ||
            order?.status === 'ESTIMATE_PENDING_APPROVAL' ||
            (order?.status === 'AWAITING_CUSTOMER' && !order?.completionDetails?.completedAt) ||
            (order?.status as any) === 'estimate_pending_approval');

    const isWaitingForPayment =
        !isTravelFeePending &&
        !isDiagnosticFeePending &&
        (order?.status === 'WAITING_FOR_PAYMENT' ||
            (order?.payment?.status !== 'PAID' && !!order?.completionDetails?.completedAt) ||
            (order?.status === 'AWAITING_CUSTOMER' && !!order?.completionDetails?.completedAt) ||
            (order?.status as any) === 'waiting_for_payment');

    const isCompleted =
        order?.status === 'COMPLETED' ||
        order?.payment?.status === 'PAID' ||
        (order?.status as any) === 'completed';

    const isRepairInProgress =
        !isTravelFeePending &&
        !isDiagnosticFeePending &&
        (order?.status === 'IN_PROGRESS' ||
            order?.status === 'REPAIR_IN_PROGRESS' ||
            (order?.repairEstimate?.status === 'APPROVED' && order?.status !== 'ACCEPTED' && order?.status !== 'DIAGNOSIS_IN_PROGRESS') ||
            order?.workStage === 'REPAIR' ||
            order?.workStage === 'TESTING' ||
            (order?.status as any) === 'repair_in_progress');

    const isClosedWithoutRepair =
        !isDiagnosticFeePending &&
        (order?.status === 'CANCELLED' ||
            order?.status === 'CLOSED_WITHOUT_REPAIR' ||
            (order?.status as any) === 'closed_without_repair');

    const isDiagnoseCompleted =
        !isTravelFeePending &&
        (!!order?.diagnosis?.completedAt ||
            order?.status === 'DIAGNOSIS_IN_PROGRESS' ||
            isWaitingForBillApproval ||
            isDiagnosticFeePending ||
            isRepairInProgress ||
            isWaitingForPayment ||
            isCompleted ||
            (order && order.status !== 'REQUESTED' && order.status !== 'ACCEPTED' && (order.status as any) !== 'pending' && (order.status as any) !== 'scheduled'));

    // Provider details
    const activeProvider = order?.providerId || (order?.quoteId ? quotes.find(q => q.id === order.quoteId)?.providerId : null);
    const providerName = activeProvider?.businessName || 'Verified Technician';
    const providerAddress = activeProvider?.location?.address?.city || activeProvider?.location?.address?.street || request.address.city;
    const providerRating = activeProvider?.averageRating ? Number(activeProvider.averageRating).toFixed(1) : '5.0';
    const providerReviews = activeProvider?.totalReviews ? `${activeProvider.totalReviews}+` : '10+';
    const providerPhone = activeProvider?.phone || activeProvider?.contactNumber || '';

    // Bill line items
    const hasItemizedEstimate = !!(order?.repairEstimate?.items && order.repairEstimate.items.length > 0);
    const estimateItems = hasItemizedEstimate
        ? order!.repairEstimate!.items
        : [
            { title: 'Baseline Inspection & Diagnostic Quote', amount: order?.initialQuoteAmount || 0 }
        ];

    const otherCharges = order?.repairEstimate?.otherCharges || 0;
    const totalBillAmount = order?.repairEstimate?.totalAmount || order?.finalAmount || order?.initialQuoteAmount || 0;

    // Diagnosis & Updated issues list
    const diagnosisSummaryText = order?.diagnosis?.summary || '';
    const hasDiagnosisIssues = !!(order?.diagnosis?.identifiedIssues && order.diagnosis.identifiedIssues.length > 0);
    const updatedIssuesList = order?.diagnosis?.identifiedIssues || [];

    // Proof photos
    const workProofPhotos = order?.completionDetails?.workProofPhotos && order.completionDetails.workProofPhotos.length > 0
        ? order.completionDetails.workProofPhotos
        : [];

    return (
        <div className="w-full py-4 sm:py-6">
            {/* Top Container with Back Navigation and Main Card */}
            <div className="flex flex-col md:flex-row items-start gap-4 sm:gap-6">
                {/* Back Arrow - Exactly on the left of the card as in user's design */}
                <button
                    onClick={() => navigate(backTarget)}
                    className="p-3 bg-white/90 hover:bg-white text-gray-700 hover:text-black rounded-full shadow-xs hover:shadow transition-all border border-gray-100 shrink-0 mt-3 md:mt-6 cursor-pointer"
                    title="Back"
                >
                    <ArrowLeft size={22} />
                </button>

                {/* Main Card with Soft Pastel Gradient */}
                <div className="flex-1 w-full bg-gradient-to-b from-[#BFE7FF] via-[#E4F6FB] to-[#FEFFE8] rounded-[2.5rem] p-6 sm:p-10 lg:p-12 shadow-sm border border-sky-100/60">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">

                        {/* LEFT COLUMN: Media Box, Title, Description, Stepper & Service Information */}
                        <div className="lg:col-span-5 space-y-4">
                            {/* Primary Media Box with #REP Badge */}
                            <div className="relative w-full aspect-square bg-[#D9D9D9] rounded-3xl overflow-hidden shadow-xs border border-white/60 flex items-center justify-center group">
                                {/* Order Number Badge (e.g. #REP-4902) or Status Badge */}
                                {order?.orderNumber ? (
                                    <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
                                        <div className="bg-white/95 backdrop-blur-md px-3.5 py-1.5 rounded-full shadow-xs text-xs sm:text-sm font-extrabold text-gray-900 tracking-wide">
                                            #{order.orderNumber}
                                        </div>
                                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold shadow-xs ${
                                            isWaitingForPayment && paymentFailure?.hasFailed
                                                ? 'bg-red-100 text-red-800 border border-red-300'
                                                : getOrderStatusBadgeClass(order.status)
                                        }`}>
                                            {isWaitingForPayment && paymentFailure?.hasFailed
                                                ? 'Payment Failed'
                                                : formatOrderStatus(order.status)}
                                        </span>
                                    </div>
                                ) : (
                                    <div className="absolute top-4 left-4 z-10 bg-white/95 backdrop-blur-md px-4 py-1.5 rounded-full shadow-xs text-xs font-bold text-gray-800 tracking-wide">
                                        {request.status}
                                    </div>
                                )}

                                {activePhoto ? (
                                    <>
                                        <img
                                            src={activePhoto}
                                            alt={request.title}
                                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 cursor-pointer"
                                            onClick={() => setIsImagePreviewOpen(true)}
                                        />
                                        <button
                                            onClick={() => setIsImagePreviewOpen(true)}
                                            className="absolute bottom-3 right-3 p-2 bg-black/40 hover:bg-black/60 text-white rounded-xl backdrop-blur-xs transition-opacity opacity-0 group-hover:opacity-100 cursor-pointer"
                                            title="View Full Image"
                                        >
                                            <ZoomIn size={16} />
                                        </button>
                                    </>
                                ) : (
                                    <div className="flex flex-col items-center justify-center text-gray-500 gap-2 p-6 text-center">
                                        <div className="w-14 h-14 rounded-2xl bg-white/60 flex items-center justify-center text-gray-400 shadow-2xs">
                                            <ImageIcon size={26} />
                                        </div>
                                        <span className="text-xs font-semibold text-gray-600">No photos attached</span>
                                    </div>
                                )}
                            </div>

                            {/* Attached Photos Thumbnail Strip (if multiple photos exist) */}
                            {mediaUrls.length > 1 && (
                                <div className="flex items-center gap-2 pt-1 overflow-x-auto pb-1">
                                    {mediaUrls.map((url, idx) => (
                                        <button
                                            key={idx}
                                            onClick={() => setActiveImageIndex(idx)}
                                            className={`relative w-14 h-14 rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                                                activeImageIndex === idx
                                                    ? 'border-blue-600 ring-2 ring-blue-300 scale-105'
                                                    : 'border-white opacity-70 hover:opacity-100'
                                            }`}
                                        >
                                            <img src={url} alt={`Thumbnail ${idx + 1}`} className="w-full h-full object-cover" />
                                        </button>
                                    ))}
                                </div>
                            )}

                            {/* Category & Tags Header (matches "Electronics, Mobile" in design) */}
                            <div className="pt-2">
                                <div className="text-xs sm:text-sm font-semibold text-gray-600 tracking-wide">
                                    {request.productBrand
                                        ? `${request.productBrand}${request.productModel ? `, ${request.productModel}` : ''}`
                                        : 'Electronics, Repair Service'}
                                </div>

                                {/* Main Request Title */}
                                <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 leading-tight mt-1 mb-3 tracking-tight">
                                    {request.title}
                                </h1>

                                {/* Description Section */}
                                <div className="space-y-1 mb-4">
                                    <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                                        Description
                                    </h2>
                                    <p className="text-sm sm:text-base text-gray-700 leading-relaxed font-normal">
                                        {request.description}
                                    </p>
                                </div>

                                {/* Horizontal Stepper Component (Design Alignment) */}
                                {order && (
                                    <div className="py-3 px-4 bg-white/70 backdrop-blur-xs rounded-2xl border border-white/80 shadow-2xs my-4">
                                        <div className="flex items-center justify-between text-xs font-semibold text-gray-700 relative">
                                            {/* Stepper Step 1: Diagnose */}
                                            <div className="flex items-center gap-1.5 z-10">
                                                <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center ${
                                                    isDiagnoseCompleted
                                                        ? 'bg-black text-white'
                                                        : 'border-2 border-black bg-white'
                                                }`}>
                                                    {isDiagnoseCompleted && (
                                                        <div className="w-1.5 h-1.5 bg-white rounded-full"></div>
                                                    )}
                                                </div>
                                                <span className="font-bold text-gray-900">
                                                    {isWaitingForPayment || isCompleted
                                                        ? 'Repair completed'
                                                        : isRepairInProgress
                                                        ? 'Repairing'
                                                        : isWaitingForBillApproval
                                                        ? 'Bill Pending Approval'
                                                        : (order.diagnosis?.completedAt || order.status === 'DIAGNOSIS_IN_PROGRESS')
                                                        ? 'Diagnose completed'
                                                        : 'Diagnosing'}
                                                </span>
                                            </div>

                                            {/* Connecting Line 1 */}
                                            <div className="flex-1 h-0.5 mx-2 bg-gray-300"></div>

                                            {/* Stepper Step 2: Repairing */}
                                            <div className="flex items-center gap-1.5 z-10">
                                                <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center ${
                                                    isRepairInProgress || isWaitingForPayment || isCompleted
                                                        ? 'bg-black text-white'
                                                        : 'border-2 border-gray-400 bg-white'
                                                }`}>
                                                    {(isRepairInProgress || isWaitingForPayment || isCompleted) && (
                                                        <div className="w-1.5 h-1.5 bg-white rounded-full"></div>
                                                    )}
                                                </div>
                                                <span className={isRepairInProgress ? 'font-bold text-gray-900' : 'text-gray-500'}>
                                                    Repairing
                                                </span>
                                            </div>

                                            {/* Connecting Line 2 */}
                                            <div className="flex-1 h-0.5 mx-2 bg-gray-300"></div>

                                            {/* Stepper Step 3: Completed */}
                                            <div className="flex items-center gap-1.5 z-10">
                                                <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center ${
                                                    isCompleted
                                                        ? 'bg-black text-white'
                                                        : 'border-2 border-gray-400 bg-white'
                                                }`}>
                                                    {isCompleted && (
                                                        <div className="w-1.5 h-1.5 bg-white rounded-full"></div>
                                                    )}
                                                </div>
                                                <span className={isCompleted ? 'font-bold text-gray-900' : 'text-gray-500'}>
                                                    Completed
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Maximum Details Addition: User-Specific Service Information Card */}
                                <div className="bg-white/80 backdrop-blur-xs rounded-2xl p-4 sm:p-5 border border-white/80 shadow-2xs space-y-3.5">
                                    <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wider flex items-center gap-1.5">
                                        <Sparkles size={14} className="text-blue-600" />
                                        Service Information
                                    </h3>

                                    {/* Urgency & Service Mode */}
                                    <div className="grid grid-cols-2 gap-2.5">
                                        <div className="bg-gray-50/90 rounded-xl p-2.5 border border-gray-100">
                                            <div className="flex items-center gap-1 text-[11px] font-medium text-gray-500">
                                                <AlertCircle size={12} className="text-amber-500" /> Urgency
                                            </div>
                                            <div className="text-xs font-bold text-gray-900 mt-0.5">
                                                {request.urgency}
                                            </div>
                                        </div>

                                        <div className="bg-gray-50/90 rounded-xl p-2.5 border border-gray-100">
                                            <div className="flex items-center gap-1 text-[11px] font-medium text-gray-500">
                                                <Home size={12} className="text-blue-500" /> Mode
                                            </div>
                                            <div className="text-xs font-bold text-gray-900 mt-0.5">
                                                {request.serviceMode === 'WORKSHOP'
                                                    ? 'Workshop Drop-off'
                                                    : request.serviceMode === 'COLLECTION_AND_RETURN'
                                                    ? 'Pick & Drop'
                                                    : 'On-Site Visit'}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Direct Provider & Selected Catalog Service Info (if direct request) */}
                                    {request.providerId && (
                                        <div className="pt-2 border-t border-gray-100 flex flex-col gap-1.5">
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="text-gray-500 font-medium">Direct Provider</span>
                                                <span className="font-bold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full">
                                                    {request.targetProvider?.businessName || 'Selected Provider'}
                                                </span>
                                            </div>
                                            {request.targetService?.name && (
                                                <div className="flex items-center justify-between text-xs">
                                                    <span className="text-gray-500 font-medium">Requested Service</span>
                                                    <span className="font-semibold text-gray-900">
                                                        {request.targetService.name}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* Address Details */}
                                    <div className="pt-2 border-t border-gray-100">
                                        <div className="flex items-start gap-2">
                                            <MapPin size={15} className="text-blue-600 shrink-0 mt-0.5" />
                                            <div className="text-xs text-gray-600 leading-relaxed">
                                                <span className="font-semibold text-gray-900 block">{request.address.houseName}</span>
                                                <span>{request.address.area}, {request.address.city}</span>
                                                <span className="block text-gray-400">{request.address.state} - {request.address.pincode}</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Appointment details if confirmed */}
                                    {order?.appointment?.scheduledDate && (
                                        <div className="pt-2 border-t border-gray-100 flex items-center gap-2">
                                            <Calendar size={15} className="text-emerald-600 shrink-0" />
                                            <div className="text-xs text-gray-700">
                                                <span className="font-bold text-gray-900">
                                                    Scheduled: {new Date(order.appointment.scheduledDate).toLocaleDateString('en-US', {
                                                        weekday: 'short',
                                                        month: 'short',
                                                        day: 'numeric'
                                                    })}
                                                </span>
                                                {order.appointment.timeSlot && (
                                                    <span className="text-gray-600 ml-1.5">• {order.appointment.timeSlot}</span>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* RIGHT COLUMN: Redesigned Dynamic View based on Order Status & User Design */}
                        <div className="lg:col-span-7">

                            {/* ========================================================================= */}
                            {/* CASE 1: ORDER EXISTS (Post-Acceptance: Bill Approval / Payment / Completed) */}
                            {/* ========================================================================= */}
                            {order ? (
                                <div className="space-y-6">
                                    {/* Top Header Row: Device on Left, Technician Card with Call/Chat on Right */}
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
                                        <div>
                                            <h2 className="text-xl sm:text-2xl font-extrabold text-gray-900 leading-tight">
                                                {request.productBrand} {request.productModel || ''}
                                            </h2>
                                            <p className="text-xs sm:text-sm text-gray-600 font-medium mt-0.5">
                                                {request.address.area}, {request.address.city}
                                            </p>
                                        </div>

                                        {/* Provider Profile Card with Call & Chat buttons */}
                                        <div className="flex items-center gap-3 bg-white/90 backdrop-blur-xs p-2.5 sm:p-3 rounded-2xl shadow-xs border border-white">
                                            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full overflow-hidden shrink-0 border-2 border-white shadow-xs bg-gradient-to-tr from-blue-500 to-indigo-600 flex items-center justify-center font-bold text-white text-sm">
                                                {getInitials(providerName)}
                                            </div>
                                            <div className="min-w-0 pr-2">
                                                <h4 className="text-xs sm:text-sm font-bold text-gray-900 truncate">
                                                    {providerName}
                                                </h4>
                                                <p className="text-[11px] text-gray-500 truncate">
                                                    {providerAddress}
                                                </p>
                                                <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-600">
                                                    <span>★ {providerRating}</span>
                                                    <span className="text-gray-400 font-normal">({providerReviews})</span>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-1.5 shrink-0 pl-1 border-l border-gray-100">
                                                {providerPhone && (
                                                    <a
                                                        href={`tel:${providerPhone}`}
                                                        className="p-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl transition-colors cursor-pointer"
                                                        title={`Call ${providerPhone}`}
                                                    >
                                                        <Phone size={15} />
                                                    </a>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => setIsChatOpen(true)}
                                                    className="relative px-3 py-2 bg-gray-900 hover:bg-black text-white rounded-xl transition-colors cursor-pointer inline-flex items-center gap-1.5 text-xs font-semibold shadow-2xs"
                                                    title="Chat with Technician"
                                                >
                                                    <MessageSquare size={15} />
                                                    <span>Chat</span>
                                                    {orderChatUnreadCount > 0 && (
                                                        <span className="ml-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold inline-flex items-center justify-center leading-none">
                                                            {orderChatUnreadCount > 99 ? '99+' : orderChatUnreadCount}
                                                        </span>
                                                    )}
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Action Required Banner for Onsite Travel Fee Payment */}
                                    {isTravelFeePending && (
                                        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-5 shadow-xs space-y-4">
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                                <div className="flex items-start gap-3">
                                                    <div className="p-2.5 bg-amber-100 text-amber-700 rounded-xl shrink-0">
                                                        <CreditCard size={20} />
                                                    </div>
                                                    <div>
                                                        <h4 className="text-sm sm:text-base font-extrabold text-amber-950">
                                                            Confirm Onsite Booking — Travel Fee Required
                                                        </h4>
                                                        <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                                                            Pay the provider&apos;s snapshotted onsite travel fee to confirm their visit. This travel fee is separate from repair costs and will never be charged again.
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="text-left sm:text-right shrink-0">
                                                    <span className="text-[11px] font-bold uppercase text-amber-700 block">Payable Now</span>
                                                    <span className="text-2xl font-black text-amber-950">
                                                        ₹{Number(order.charges?.travel?.amount || 0).toLocaleString()}
                                                    </span>
                                                </div>
                                            </div>

                                            {paymentFailure?.hasFailed && (
                                                <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-800 flex items-center gap-2">
                                                    <AlertCircle size={15} className="text-red-600 shrink-0" />
                                                    <span><strong>Previous attempt failed:</strong> {paymentFailure.reason}</span>
                                                </div>
                                            )}

                                            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                                                <button
                                                    type="button"
                                                    disabled={isPaying || (customerWallet?.balance ?? 0) < Number(order.charges?.travel?.amount || 0)}
                                                    onClick={() => handleOrderChargePayment(order.id || order._id!, 'TRAVEL_FEE', 'WALLET', order.orderNumber)}
                                                    className="px-4 py-2.5 rounded-xl text-xs font-bold border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
                                                >
                                                    <Wallet size={14} />
                                                    Pay via Wallet (₹{(customerWallet?.balance ?? 0).toFixed(0)})
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={isPaying}
                                                    onClick={() => handleOrderChargePayment(order.id || order._id!, 'TRAVEL_FEE', 'ONLINE', order.orderNumber)}
                                                    className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 cursor-pointer disabled:opacity-50 inline-flex items-center gap-2 shadow-xs"
                                                >
                                                    {isPaying ? <RefreshCw size={14} className="animate-spin" /> : <CreditCard size={14} />}
                                                    {paymentFailure?.hasFailed ? 'Retry Travel Fee Payment' : `Pay ₹${Number(order.charges?.travel?.amount || 0).toLocaleString()} with Razorpay`}
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {/* Action Required Banner for Diagnostic Fee Payment (after declining estimate) */}
                                    {isDiagnosticFeePending && (
                                        <div className="bg-orange-50 border-2 border-orange-300 rounded-2xl p-5 shadow-xs space-y-4">
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                                <div className="flex items-start gap-3">
                                                    <div className="p-2.5 bg-orange-100 text-orange-700 rounded-xl shrink-0">
                                                        <AlertCircle size={20} />
                                                    </div>
                                                    <div>
                                                        <h4 className="text-sm sm:text-base font-extrabold text-orange-950">
                                                            Diagnostic Fee Payment Required to Close Order
                                                        </h4>
                                                        <p className="text-xs text-orange-900 mt-0.5 leading-relaxed">
                                                            You declined the repair estimate. Because the technician performed detailed diagnostic work, the snapshotted diagnostic fee applies.
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="text-left sm:text-right shrink-0">
                                                    <span className="text-[11px] font-bold uppercase text-orange-700 block">Diagnostic Fee Due</span>
                                                    <span className="text-2xl font-black text-orange-950">
                                                        ₹{Number(order.charges?.diagnostic?.fee || 0).toLocaleString()}
                                                    </span>
                                                </div>
                                            </div>

                                            {order.charges?.diagnostic?.description && (
                                                <div className="bg-white/80 rounded-xl p-3 border border-orange-200 text-xs text-gray-800">
                                                    <span className="font-bold text-orange-950 block mb-0.5">Diagnostic Work Performed:</span>
                                                    <span>{order.charges.diagnostic.description}</span>
                                                </div>
                                            )}

                                            {paymentFailure?.hasFailed && (
                                                <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-800 flex items-center gap-2">
                                                    <AlertCircle size={15} className="text-red-600 shrink-0" />
                                                    <span><strong>Previous attempt failed:</strong> {paymentFailure.reason}</span>
                                                </div>
                                            )}

                                            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                                                <button
                                                    type="button"
                                                    disabled={isPaying || (customerWallet?.balance ?? 0) < Number(order.charges?.diagnostic?.fee || 0)}
                                                    onClick={() => handleOrderChargePayment(order.id || order._id!, 'DIAGNOSTIC_FEE', 'WALLET', order.orderNumber)}
                                                    className="px-4 py-2.5 rounded-xl text-xs font-bold border border-gray-300 bg-white hover:bg-gray-50 text-gray-800 cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
                                                >
                                                    <Wallet size={14} />
                                                    Pay via Wallet (₹{(customerWallet?.balance ?? 0).toFixed(0)})
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={isPaying}
                                                    onClick={() => handleOrderChargePayment(order.id || order._id!, 'DIAGNOSTIC_FEE', 'ONLINE', order.orderNumber)}
                                                    className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-orange-600 hover:bg-orange-700 cursor-pointer disabled:opacity-50 inline-flex items-center gap-2 shadow-xs"
                                                >
                                                    {isPaying ? <RefreshCw size={14} className="animate-spin" /> : <CreditCard size={14} />}
                                                    {paymentFailure?.hasFailed ? 'Retry Diagnostic Payment' : `Pay ₹${Number(order.charges?.diagnostic?.fee || 0).toLocaleString()} with Razorpay`}
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {/* Action Required Banner for Estimate Approval */}
                                    {isWaitingForBillApproval && (
                                        <div className="bg-gradient-to-r from-amber-50 via-orange-50 to-amber-50 border border-amber-200/90 rounded-2xl p-4 sm:p-5 shadow-xs flex items-start gap-3.5">
                                            <div className="p-2 bg-amber-100 text-amber-700 rounded-xl shrink-0 mt-0.5">
                                                <AlertCircle size={20} />
                                            </div>
                                            <div className="flex-1">
                                                <h4 className="text-sm font-bold text-amber-950">
                                                    Action Required: Review Updated Repair Bill & Problems
                                                </h4>
                                                <p className="text-xs text-amber-800 mt-1 leading-relaxed">
                                                    The technician has completed physical diagnosis and submitted an updated itemized repair bill with identified problems. Review the updated findings and price below to <strong>Approve</strong> and start repair, or <strong>Decline</strong>.
                                                </p>
                                            </div>
                                        </div>
                                    )}

                                    {/* Technician Physical Diagnosis & Problem Findings Card */}
                                    {(diagnosisSummaryText || hasDiagnosisIssues) && (
                                        <div className="bg-white/95 backdrop-blur-md rounded-2xl p-5 sm:p-6 shadow-xs border border-white/90 space-y-3.5">
                                            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                                                <div className="flex items-center gap-2">
                                                    <Wrench size={18} className="text-blue-600" />
                                                    <h3 className="text-sm sm:text-base font-extrabold text-gray-900 tracking-tight">
                                                        Technician Physical Diagnosis & Problem Findings
                                                    </h3>
                                                </div>
                                                {order.diagnosis?.completedAt && (
                                                    <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full flex items-center gap-1 border border-emerald-100">
                                                        <CheckCircle2 size={13} />
                                                        Recorded {formatTimeAgo(order.diagnosis.completedAt)}
                                                    </span>
                                                )}
                                            </div>

                                            {diagnosisSummaryText && (
                                                <div className="bg-blue-50/60 rounded-xl p-3.5 border border-blue-100/70">
                                                    <span className="text-[11px] font-bold text-blue-900 uppercase tracking-wider block mb-1">
                                                        Diagnostic Summary
                                                    </span>
                                                    <p className="text-xs sm:text-sm text-gray-800 leading-relaxed font-medium">
                                                        {diagnosisSummaryText}
                                                    </p>
                                                </div>
                                            )}

                                            {hasDiagnosisIssues && (
                                                <div className="space-y-2 pt-1">
                                                    <span className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                                                        <AlertCircle size={14} className="text-amber-500" />
                                                        Identified Problems / Component Issues ({updatedIssuesList.length})
                                                    </span>
                                                    <div className="space-y-1.5">
                                                        {updatedIssuesList.map((issue, idx) => (
                                                            <div key={idx} className="flex items-center gap-2.5 text-xs sm:text-sm text-gray-800 bg-amber-50/80 p-2.5 rounded-xl border border-amber-200/60">
                                                                <div className="w-2 h-2 rounded-full bg-amber-500 shrink-0"></div>
                                                                <span className="font-semibold">{issue}</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* Payment Failed / Declined Alert Banner */}
                                    {isWaitingForPayment && paymentFailure?.hasFailed && (
                                        <div className="bg-red-50/95 border-2 border-red-200 rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                                            <div className="flex items-start gap-3.5">
                                                <div className="p-2.5 bg-red-100 text-red-600 rounded-xl shrink-0 mt-0.5">
                                                    <AlertCircle size={22} />
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <h4 className="text-sm font-extrabold text-red-950">
                                                            Payment Failed / Declined
                                                        </h4>
                                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-200/90 text-red-800 uppercase tracking-wide">
                                                            Declined
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-red-800 mt-1 leading-relaxed">
                                                        {paymentFailure.reason || 'Your payment attempt was declined or was not completed. Please retry using Razorpay.'}
                                                    </p>
                                                    {paymentFailure.failedAt && (
                                                        <p className="text-[11px] text-red-600/80 mt-1 font-medium">
                                                            Attempted {formatTimeAgo(paymentFailure.failedAt)}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2.5 w-full sm:w-auto shrink-0">
                                                <button
                                                    onClick={() => setIsPaymentModalOpen(true)}
                                                    className="flex-1 sm:flex-initial px-3.5 py-2 rounded-xl text-xs font-bold text-gray-700 bg-white hover:bg-gray-100 border border-gray-200 transition-all cursor-pointer shadow-2xs"
                                                >
                                                    Other Methods
                                                </button>
                                                <button
                                                    onClick={handleRetryRazorpayPayment}
                                                    disabled={isPaying}
                                                    className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-red-600 hover:bg-red-700 active:scale-95 transition-all shadow-xs cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                                                >
                                                    {isPaying ? <RefreshCw size={15} className="animate-spin" /> : <RotateCcw size={15} />}
                                                    Retry Payment
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {/* Main Bill Container */}
                                    <div className="relative bg-white/95 backdrop-blur-md rounded-2xl p-5 sm:p-6 shadow-xs border border-white/90">
                                        {/* Bill Header with Title & Action Buttons */}
                                        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-100">
                                            <div className="flex items-baseline gap-2">
                                                <h3 className="text-base sm:text-lg font-extrabold text-gray-900 tracking-tight underline underline-offset-8 decoration-gray-900 decoration-2">
                                                    {isWaitingForBillApproval ? 'UPDATED REPAIR BILL' : isDiagnosticFeePending ? 'DIAGNOSTIC FEE DUE' : isTravelFeePending ? 'BOOKING SUMMARY' : isWaitingForPayment ? 'FINAL BILL' : isCompleted ? 'SERVICE INVOICE' : 'ESTIMATED BILLING'}
                                                </h3>
                                                <span className="text-xs sm:text-sm font-medium">
                                                    {isTravelFeePending && <span className="text-amber-700 font-semibold">(Awaiting Onsite Travel Fee)</span>}
                                                    {isDiagnosticFeePending && <span className="text-orange-700 font-semibold">(Awaiting Diagnostic Fee Payment)</span>}
                                                    {isWaitingForBillApproval && <span className="text-gray-500">(Waiting for Bill Approval)</span>}
                                                    {isWaitingForPayment && (
                                                        paymentFailure?.hasFailed ? (
                                                            <span className="text-red-600 font-bold flex items-center gap-1 inline-flex">
                                                                <AlertCircle size={13} />
                                                                (Payment Failed - Action Required)
                                                            </span>
                                                        ) : (
                                                            <span className="text-gray-500">(Waiting for payment)</span>
                                                        )
                                                    )}
                                                    {isCompleted && <span className="text-gray-500">(Completed)</span>}
                                                    {isRepairInProgress && <span className="text-gray-500">(Repair in progress)</span>}
                                                    {isClosedWithoutRepair && <span className="text-gray-500">(Closed without repair)</span>}
                                                </span>
                                            </div>

                                            {/* Action Buttons on Right of Bill Header */}
                                            <div className="flex items-center gap-2">
                                                {/* State: Waiting for Bill Approval -> [Decline] & [Approve] */}
                                                {isWaitingForBillApproval && (
                                                    <>
                                                        <button
                                                            onClick={() => setIsDeclineModalOpen(true)}
                                                            className="px-4 py-1.5 rounded-xl text-xs sm:text-sm font-bold text-red-600 hover:text-red-700 hover:bg-red-50 border border-red-200 transition-all cursor-pointer"
                                                        >
                                                            Decline
                                                        </button>
                                                        <button
                                                            onClick={() => handleEstimateDecision('APPROVE')}
                                                            disabled={isSubmittingDecision}
                                                            className="px-5 py-1.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-black hover:bg-gray-800 transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
                                                        >
                                                            {isSubmittingDecision ? <RefreshCw size={13} className="animate-spin" /> : <Check size={14} />}
                                                            Approve Updated Bill
                                                        </button>
                                                    </>
                                                )}

                                                {/* State: Waiting for payment -> [Retry Payment] or [Continue to pay] */}
                                                {isWaitingForPayment && (
                                                    paymentFailure?.hasFailed ? (
                                                        <button
                                                            onClick={handleRetryRazorpayPayment}
                                                            disabled={isPaying}
                                                            className="px-5 py-2 rounded-xl text-xs sm:text-sm font-bold text-white bg-red-600 hover:bg-red-700 active:scale-95 transition-all shadow-xs cursor-pointer flex items-center gap-2 disabled:opacity-50"
                                                        >
                                                            {isPaying ? <RefreshCw size={14} className="animate-spin" /> : <RotateCcw size={14} />}
                                                            Retry Payment
                                                        </button>
                                                    ) : (
                                                        <button
                                                            onClick={() => setIsPaymentModalOpen(true)}
                                                            className="px-6 py-2 rounded-xl text-xs sm:text-sm font-bold text-white bg-black hover:bg-gray-800 transition-all shadow-xs cursor-pointer flex items-center gap-2"
                                                        >
                                                            <CreditCard size={15} />
                                                            Continue to pay
                                                        </button>
                                                    )
                                                )}

                                                {/* State: Completed -> [Download Invoice] */}
                                                {isCompleted && (
                                                    <button
                                                        onClick={handleDownloadInvoice}
                                                        className="px-5 py-2 rounded-xl text-xs sm:text-sm font-bold text-gray-900 bg-gray-100 hover:bg-gray-200 transition-all border border-gray-200 shadow-2xs cursor-pointer flex items-center gap-2"
                                                    >
                                                        <Download size={15} />
                                                        Download Invoice
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        {/* Bill Table */}
                                        <div className="relative mt-4">
                                            {/* Green [PAID] Stamp Overlay when order is completed */}
                                            {isCompleted && (
                                                <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                                                    <div className="border-4 border-emerald-600 text-emerald-600 font-black text-3xl sm:text-4xl tracking-widest px-6 py-2 rounded-xl rotate-[-12deg] bg-white/80 backdrop-blur-2xs shadow-lg uppercase">
                                                        PAID
                                                    </div>
                                                </div>
                                            )}

                                            <table className="w-full text-xs sm:text-sm">
                                                <thead>
                                                    <tr className="text-gray-400 font-medium text-left border-b border-gray-100">
                                                        <th className="pb-2.5 font-semibold">Parts / Service Items</th>
                                                        <th className="pb-2.5 text-right font-semibold">Amount</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-50">
                                                    {estimateItems.map((item, idx) => (
                                                        <tr key={idx} className="text-gray-800">
                                                            <td className="py-2.5 font-medium">{item.title}</td>
                                                            <td className="py-2.5 text-right font-semibold">₹{item.amount.toLocaleString()}</td>
                                                        </tr>
                                                    ))}
                                                    
                                                    {hasItemizedEstimate && otherCharges > 0 && (
                                                        <tr className="text-gray-800">
                                                            <td className="py-2.5 font-medium">Other Charges</td>
                                                            <td className="py-2.5 text-right font-semibold">₹{otherCharges.toLocaleString()}</td>
                                                        </tr>
                                                    )}
                                                    <tr className="border-t-2 border-gray-900/10 font-bold text-sm sm:text-base text-gray-900">
                                                        <td className="pt-3">
                                                            <span>Total quote:</span>
                                                            {order?.isAmountRevised && order.initialQuoteAmount !== totalBillAmount && (
                                                                <span className="block text-[11px] font-medium text-blue-600">
                                                                    (Revised from initial ₹{order.initialQuoteAmount?.toLocaleString()})
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className="pt-3 text-right font-extrabold text-blue-700">₹{totalBillAmount.toLocaleString()}</td>
                                                    </tr>
                                                </tbody>
                                            </table>

                                            {(order?.repairEstimate?.warranty || order?.repairEstimate?.notes) && (
                                                <div className="mt-4 pt-3 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                                                    {order.repairEstimate.warranty && (
                                                        <div className="flex items-center gap-1.5 text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg">
                                                            <ShieldCheck size={14} />
                                                            <span>Warranty: {order.repairEstimate.warranty}</span>
                                                        </div>
                                                    )}
                                                    {order.repairEstimate.notes && (
                                                        <div className="text-gray-500 italic">
                                                            Technician Note: "{order.repairEstimate.notes}"
                                                        </div>
                                                    )}
                                                </div>
                                            )}

                                            {/* Onsite Travel Fee Already Paid Notice */}
                                            {order?.charges?.travel?.applicable && order.charges.travel.paymentStatus === 'PAID' && (
                                                <div className="mt-3 bg-blue-50/80 border border-blue-200 rounded-xl p-3 flex items-center justify-between text-xs text-blue-900">
                                                    <span className="font-semibold flex items-center gap-1.5">
                                                        <CheckCircle2 size={14} className="text-blue-600" />
                                                        Onsite Travel Fee (₹{order.charges.travel.amount.toLocaleString()}) already paid at booking
                                                    </span>
                                                    <span className="text-blue-700 font-bold">Not charged again</span>
                                                </div>
                                            )}

                                            {/* Conditional Diagnostic Fee Disclosure during Estimate Review */}
                                            {isWaitingForBillApproval && (
                                                <div className={`mt-3 rounded-xl p-3.5 border text-xs space-y-1.5 ${
                                                    order?.charges?.diagnostic?.performed && (order?.charges?.diagnostic?.fee ?? 0) > 0
                                                        ? 'bg-indigo-50/70 border-indigo-200 text-indigo-950'
                                                        : 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                                                }`}>
                                                    <div className="flex items-center justify-between font-bold">
                                                        <span>
                                                            {order?.charges?.diagnostic?.performed && (order?.charges?.diagnostic?.fee ?? 0) > 0
                                                                ? 'Diagnostic Fee (Applies ONLY if you decline)'
                                                                : 'Inspection Only — No Diagnostic Fee'}
                                                        </span>
                                                        <span className="text-sm font-extrabold">
                                                            ₹{order?.charges?.diagnostic?.performed ? Number(order.charges.diagnostic.fee || 0).toLocaleString() : '0'}
                                                        </span>
                                                    </div>
                                                    {order?.charges?.diagnostic?.performed && order.charges.diagnostic.description && (
                                                        <p className="text-[11px] text-indigo-900">
                                                            <strong>Diagnostic work recorded:</strong> {order.charges.diagnostic.description}
                                                        </p>
                                                    )}
                                                    <p className="text-[11px] opacity-85">
                                                        {order?.charges?.diagnostic?.performed && (order?.charges?.diagnostic?.fee ?? 0) > 0
                                                            ? `If you Approve, repair continues for ₹${totalBillAmount.toLocaleString()} with no separate diagnostic fee. If you Decline, ₹${Number(order.charges.diagnostic.fee || 0).toLocaleString()} is payable to close the order.`
                                                            : 'No detailed troubleshooting was performed. If you Decline this estimate, ₹0 diagnostic fee will be charged and the order closes immediately.'}
                                                    </p>
                                                </div>
                                            )}

                                            {isWaitingForPayment && paymentFailure?.hasFailed && (
                                                <div className="mt-4 pt-3 border-t border-red-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-red-50/80 p-3.5 rounded-xl border border-red-200">
                                                    <div className="flex items-center gap-2.5 text-xs text-red-800">
                                                        <AlertTriangle size={16} className="text-red-600 shrink-0" />
                                                        <div>
                                                            <span className="font-bold">Payment Attempt Failed:</span>
                                                            <span className="ml-1 text-red-700">{paymentFailure.reason}</span>
                                                        </div>
                                                    </div>
                                                    <button
                                                        onClick={handleRetryRazorpayPayment}
                                                        disabled={isPaying}
                                                        className="text-xs font-bold text-red-700 hover:text-red-900 underline underline-offset-4 flex items-center gap-1.5 cursor-pointer self-start sm:self-auto shrink-0"
                                                    >
                                                        {isPaying ? <RefreshCw size={12} className="animate-spin" /> : <RotateCcw size={12} />}
                                                        Retry with Razorpay
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Closed / Declined Notice */}
                                    {isClosedWithoutRepair && (
                                        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 shadow-2xs flex items-start gap-3">
                                            <XCircle className="text-rose-600 shrink-0 mt-0.5" size={20} />
                                            <div className="space-y-1">
                                                <h4 className="text-sm font-bold text-rose-900">Order Closed Without Repair</h4>
                                                <p className="text-xs text-rose-700 mt-0.5">
                                                    You declined the updated repair estimate. This service order has been closed without repair.
                                                    {order?.repairEstimate?.rejectionReason && (
                                                        <span className="block italic mt-1 font-medium">Reason: "{order.repairEstimate.rejectionReason}"</span>
                                                    )}
                                                </p>
                                                <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-semibold">
                                                    {order?.charges?.diagnostic?.performed && (order?.charges?.diagnostic?.fee ?? 0) > 0 ? (
                                                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                                            Diagnostic Fee Paid: ₹{order.charges.diagnostic.fee.toLocaleString()}
                                                        </span>
                                                    ) : (
                                                        <span className="px-2.5 py-0.5 rounded-full bg-white border border-rose-200 text-rose-800">
                                                            Inspection Only — No Diagnostic Fee Charged (₹0)
                                                        </span>
                                                    )}
                                                    {order?.charges?.travel?.applicable && order.charges.travel.paymentStatus === 'PAID' && (
                                                        <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800">
                                                            Onsite Travel Fee Paid at Booking: ₹{order.charges.travel.amount.toLocaleString()}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Proof of Work Photos if waiting for payment */}
                                    {isWaitingForPayment && workProofPhotos.length > 0 && (
                                        <div className="bg-white/90 backdrop-blur-xs rounded-2xl p-5 shadow-xs border border-white">
                                            <h4 className="text-sm font-bold text-gray-900 mb-3 flex items-center gap-2">
                                                <CheckCircle2 size={16} className="text-emerald-600" />
                                                Work Completion Proof ({workProofPhotos.length})
                                            </h4>
                                            <div className="grid grid-cols-2 gap-4">
                                                {workProofPhotos.map((proof, idx) => (
                                                    <div key={idx} className="space-y-1.5">
                                                        <div className="w-full aspect-video rounded-xl overflow-hidden bg-gray-100 border border-gray-200/80 shadow-2xs">
                                                            <PresignedImage src={proof.url} alt={proof.caption} className="w-full h-full object-cover" />
                                                        </div>
                                                        <p className="text-xs font-semibold text-gray-700 text-center">{proof.caption}</p>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* 3. STATE: Completed -> Write a Review & Raise Ticket */}
                                    {isCompleted && (
                                        <div className="bg-white/90 backdrop-blur-xs rounded-2xl p-5 shadow-xs border border-white flex flex-col sm:flex-row items-center justify-between gap-6">
                                            {/* Write a review component */}
                                            <div className="flex-1 w-full">
                                                <h4 className="text-sm font-bold text-gray-900 mb-2">Write a review</h4>

                                                {order.review?.rating ? (
                                                    <div className="space-y-1 bg-emerald-50/70 p-3 rounded-xl border border-emerald-100">
                                                        <div className="flex items-center gap-1 text-amber-500">
                                                            {[1, 2, 3, 4, 5].map((star) => (
                                                                <Star
                                                                    key={star}
                                                                    size={16}
                                                                    className={star <= order.review!.rating ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}
                                                                />
                                                            ))}
                                                            <span className="text-xs font-bold text-gray-700 ml-2">You rated {order.review.rating}/5</span>
                                                        </div>
                                                        {order.review.comment && (
                                                            <p className="text-xs text-gray-600 italic">"{order.review.comment}"</p>
                                                        )}
                                                        {order.review.reply?.message && (
                                                            <div className="mt-2 bg-white/90 border border-emerald-200/80 rounded-lg p-2.5">
                                                                <span className="text-[11px] font-bold text-indigo-800 block">
                                                                    Provider Response:
                                                                </span>
                                                                <p className="text-xs text-gray-700 italic mt-0.5">
                                                                    "{order.review.reply.message}"
                                                                </p>
                                                            </div>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <div className="space-y-3">
                                                        <div className="flex items-center gap-1.5">
                                                            {[1, 2, 3, 4, 5].map((star) => (
                                                                <button
                                                                    key={star}
                                                                    type="button"
                                                                    onClick={() => setUserRating(star)}
                                                                    onMouseEnter={() => setHoverRating(star)}
                                                                    onMouseLeave={() => setHoverRating(0)}
                                                                    className="p-1 hover:scale-110 transition-transform cursor-pointer"
                                                                >
                                                                    <Star
                                                                        size={20}
                                                                        className={
                                                                            star <= (hoverRating || userRating)
                                                                                ? 'fill-amber-400 text-amber-400'
                                                                                : 'text-gray-300'
                                                                        }
                                                                    />
                                                                </button>
                                                            ))}
                                                        </div>

                                                        <div className="flex gap-2">
                                                            <input
                                                                type="text"
                                                                value={reviewComment}
                                                                onChange={(e) => setReviewComment(e.target.value)}
                                                                placeholder="Leave technician feedback..."
                                                                className="flex-1 text-xs bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 outline-none focus:ring-1 focus:ring-blue-500"
                                                            />
                                                            <button
                                                                onClick={handleSubmitReview}
                                                                disabled={isSubmittingReview}
                                                                className="px-4 py-2 bg-black hover:bg-gray-800 text-white rounded-xl text-xs font-bold transition-all disabled:opacity-50 cursor-pointer"
                                                            >
                                                                {isSubmittingReview ? 'Submitting...' : 'Submit'}
                                                            </button>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Raise a ticket button */}
                                            <div className="shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => setIsRaiseTicketOpen(true)}
                                                    className="px-4 py-2.5 rounded-xl border border-gray-300 hover:bg-gray-100 text-gray-700 text-xs font-bold transition-all shadow-2xs flex items-center gap-2 cursor-pointer"
                                                >
                                                    <AlertTriangle size={15} className="text-amber-500" />
                                                    Raise a ticket
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                </div>
                            ) : (
                                /* ========================================================================= */
                                /* CASE 2: NO ORDER YET (Quotes Reviewing Feed)                              */
                                /* ========================================================================= */
                                <div>
                                    {/* Top Sub-Header Row: Device & Location on Left, Time & Cancel Button on Right */}
                                    <div className="flex items-start justify-between gap-4 pb-4">
                                        <div>
                                            <h2 className="text-sm sm:text-base font-bold text-gray-900 leading-tight">
                                                {request.productBrand
                                                    ? `${request.productBrand} ${request.productModel || ''}`
                                                    : request.title}
                                            </h2>
                                            <p className="text-xs sm:text-sm text-gray-600 font-medium mt-0.5">
                                                {request.address.area}, {request.address.city}
                                            </p>
                                        </div>

                                        <div className="flex items-center gap-3 shrink-0">
                                            <span className="text-xs sm:text-sm text-gray-600 font-medium whitespace-nowrap">
                                                {formatTimeAgo(request.createdAt)}
                                            </span>

                                            {/* Red Cancel Button */}
                                            {canCancel && (
                                                <button
                                                    onClick={() => setIsCancelModalOpen(true)}
                                                    disabled={isCancelling}
                                                    className="bg-[#FF2E2E] hover:bg-red-600 active:scale-95 text-white font-bold px-5 py-2 rounded-xl text-xs sm:text-sm transition-all shadow-xs disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                                                >
                                                    {isCancelling ? <RefreshCw size={14} className="animate-spin" /> : null}
                                                    Cancel
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Quotes Received Header */}
                                    <div className="mt-2 mb-4">
                                        <h3 className="text-base sm:text-lg font-bold text-gray-900 border-b-2 border-gray-900/60 pb-0.5 inline-block tracking-tight">
                                            {quotes.length} {quotes.length === 1 ? 'Quote' : 'Quotes'} received
                                        </h3>
                                    </div>

                                    {/* Quotes Cards Section */}
                                    {quotes.length === 0 ? (
                                        <div className="bg-white/80 backdrop-blur-xs rounded-2xl p-8 border border-white/80 text-center shadow-2xs space-y-3 mt-2">
                                            <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto shadow-2xs">
                                                <Clock size={22} className="animate-pulse" />
                                            </div>
                                            <h4 className="text-base font-bold text-gray-800">
                                                {request.providerId
                                                    ? `Waiting for quote from ${request.targetProvider?.businessName || 'selected provider'}`
                                                    : 'Waiting for technician quotes'}
                                            </h4>
                                            <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto leading-relaxed">
                                                {request.providerId
                                                    ? `This direct request was sent exclusively to ${request.targetProvider?.businessName || 'your chosen provider'}. Only they can review your issue and send a quote.`
                                                    : `Verified service technicians in your area (${request.address.city}) have been notified. Quotes will appear here as soon as they review your issue.`}
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="space-y-3.5">
                                            {quotes.map((quote) => {
                                                const isExpanded = !!expandedQuotes[quote.id];
                                                const isAccepted = quote.status === 'accepted';
                                                const isRejected = quote.status === 'rejected';
                                                const canAcceptQuote =
                                                    (request.status === 'OPEN' || request.status === 'QUOTING') &&
                                                    quote.status === 'pending';

                                                const qProviderName = quote.providerId?.businessName || 'Verified Technician';
                                                const qProviderAddress = quote.providerId?.location?.address?.city || request.address.city;
                                                const qProviderRating = quote.providerId?.averageRating ? Number(quote.providerId.averageRating).toFixed(1) : '5.0';
                                                const qProviderReviews = quote.providerId?.totalReviews ? `${quote.providerId.totalReviews}+` : '4k+';

                                                return (
                                                    <div
                                                        key={quote.id}
                                                        className={`bg-white/95 backdrop-blur-xs rounded-2xl p-4 sm:p-5 shadow-xs border transition-all ${
                                                            isAccepted
                                                                ? 'border-purple-300 ring-2 ring-purple-100 bg-purple-50/40'
                                                                : 'border-white/90 hover:shadow-md'
                                                        }`}
                                                    >
                                                        {/* Top Row: Provider Avatar + Info on Left, Estimated + Accept on Right */}
                                                        <div className="flex items-center justify-between gap-4">
                                                            {/* Left: Avatar + Details */}
                                                            <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                                                                <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-full overflow-hidden shrink-0 border-2 border-white shadow-xs bg-gradient-to-tr from-blue-500 to-indigo-600 flex items-center justify-center font-bold text-white text-base">
                                                                    {getInitials(qProviderName)}
                                                                </div>

                                                                <div className="min-w-0">
                                                                    <h4 className="text-base sm:text-lg font-bold text-gray-900 truncate leading-snug">
                                                                        {qProviderName}
                                                                    </h4>
                                                                    <p className="text-xs text-gray-500 truncate mt-0.5">
                                                                        {qProviderAddress}
                                                                    </p>
                                                                    <div className="flex items-center gap-1 text-xs font-bold text-emerald-600 mt-1">
                                                                        <span>★ {qProviderRating}</span>
                                                                        <span className="text-gray-400 font-normal">({qProviderReviews})</span>
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            {/* Right: Estimated Total, Travel Fee & Accept Action */}
                                                            <div className="flex flex-col items-end shrink-0">
                                                                <div className="flex items-baseline gap-1.5 sm:gap-2">
                                                                    <span className="text-xs sm:text-sm text-gray-500 font-medium">
                                                                        Estimated :
                                                                    </span>
                                                                    <span className="text-base sm:text-xl font-extrabold text-gray-900">
                                                                        ₹{quote.estimatedTotal?.toLocaleString()}
                                                                    </span>
                                                                </div>
                                                                {isOnsiteRequest && (quote.providerId?.travelFee ?? 0) > 0 && (
                                                                    <span className="text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full mt-1 border border-blue-100">
                                                                        + ₹{Number(quote.providerId.travelFee).toLocaleString()} Onsite Travel Fee
                                                                    </span>
                                                                )}

                                                                {/* Status or Accept Button */}
                                                                <div className="mt-2">
                                                                    {isAccepted ? (
                                                                        <span className="px-4 py-1.5 bg-purple-100 text-purple-700 text-xs font-bold rounded-xl uppercase tracking-wider flex items-center gap-1 shadow-2xs">
                                                                            <CheckCircle size={13} />
                                                                            Accepted
                                                                        </span>
                                                                    ) : isRejected ? (
                                                                        <span className="px-3.5 py-1.5 bg-gray-100 text-gray-500 text-xs font-bold rounded-xl uppercase tracking-wider">
                                                                            Rejected
                                                                        </span>
                                                                    ) : canAcceptQuote ? (
                                                                        <button
                                                                            onClick={() => {
                                                                                setSelectedQuoteId(quote.id);
                                                                                setIsAcceptModalOpen(true);
                                                                            }}
                                                                            className="bg-[#2563EB] hover:bg-blue-700 active:scale-95 text-white font-semibold px-6 py-2 rounded-xl text-sm transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
                                                                        >
                                                                            Accept
                                                                        </button>
                                                                    ) : null}
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* Expansion: Breakdown & Scope */}
                                                        <div className="mt-3 pt-3 border-t border-gray-100">
                                                            <button
                                                                onClick={() => toggleQuoteExpand(quote.id)}
                                                                className="w-full flex items-center justify-between text-xs font-semibold text-gray-500 hover:text-gray-800 transition-colors cursor-pointer py-1"
                                                            >
                                                                <span className="flex items-center gap-1.5">
                                                                    <Wrench size={13} className="text-blue-500" />
                                                                    {isExpanded ? 'Hide Cost Breakdown & Notes' : 'View Cost Breakdown & Warranty'}
                                                                </span>
                                                                {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                                            </button>

                                                            {isExpanded && (
                                                                <div className="mt-3 pt-2 text-xs space-y-2 bg-gray-50/90 rounded-xl p-3.5 border border-gray-100">
                                                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pb-2 border-b border-gray-200/60">
                                                                        <div>
                                                                            <span className="text-gray-500 block text-[11px]">Labor Cost</span>
                                                                            <span className="font-bold text-gray-800">₹{quote.laborCost}</span>
                                                                        </div>
                                                                        <div>
                                                                            <span className="text-gray-500 block text-[11px]">Parts Cost</span>
                                                                            <span className="font-bold text-gray-800">₹{quote.partsCost}</span>
                                                                        </div>
                                                                        <div>
                                                                            <span className="text-gray-500 block text-[11px]">Est. Duration</span>
                                                                            <span className="font-bold text-gray-800">{formatRepairDuration(quote.estimatedRepairTime)}</span>
                                                                        </div>
                                                                    </div>

                                                                    {quote.includeWarrenty && (
                                                                        <div className="text-emerald-700 font-semibold flex items-center gap-1.5 pt-0.5">
                                                                            <ShieldCheck size={14} className="text-emerald-600" />
                                                                            Includes 90-day parts and labor warranty
                                                                        </div>
                                                                    )}

                                                                    {quote.technicalNotes && (
                                                                        <div className="pt-1 text-gray-600">
                                                                            <span className="font-semibold text-gray-700 block text-[11px] mb-0.5">Technician Notes:</span>
                                                                            <p className="bg-white p-2 rounded-lg border border-gray-100 italic leading-relaxed text-gray-700">
                                                                                "{quote.technicalNotes}"
                                                                            </p>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            )}

                        </div>

                    </div>
                </div>
            </div>

            {/* Cancel Confirmation Modal */}
            <Modal
                isOpen={isCancelModalOpen}
                onClose={() => setIsCancelModalOpen(false)}
                title="Cancel Service Request"
            >
                <div className="flex flex-col gap-4">
                    <div className="flex items-center gap-4 bg-orange-50 text-orange-800 p-4 rounded-xl">
                        <AlertCircle size={24} className="shrink-0 text-orange-600" />
                        <p className="text-sm font-medium">
                            Are you sure you want to cancel this request? Technicians will no longer be able to submit quotes.
                        </p>
                    </div>

                    <div className="flex justify-end gap-3 mt-4">
                        <button
                            onClick={() => setIsCancelModalOpen(false)}
                            className="px-5 py-2.5 rounded-xl font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors cursor-pointer text-sm"
                        >
                            Keep Request
                        </button>
                        <button
                            onClick={executeCancel}
                            disabled={isCancelling}
                            className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-white bg-[#FF2E2E] hover:bg-red-600 transition-colors disabled:opacity-50 cursor-pointer text-sm"
                        >
                            {isCancelling ? <RefreshCw size={16} className="animate-spin" /> : <XCircle size={16} />}
                            Confirm Cancel
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Accept Quote Modal */}
            <Modal
                isOpen={isAcceptModalOpen}
                onClose={() => setIsAcceptModalOpen(false)}
                title="Accept Quote & Confirm Order"
            >
                {(() => {
                    const selectedTravelFee =
                        isOnsiteRequest && selectedQuote?.providerId?.offersOnsite
                            ? Number(selectedQuote.providerId.travelFee || 0)
                            : 0;
                    const requiresTravelPay = isOnsiteRequest && selectedTravelFee > 0;
                    const walletBalance = customerWallet?.balance ?? 0;

                    return (
                        <div className="flex flex-col gap-4">
                            <div className="flex items-start gap-4 bg-blue-50 text-blue-900 p-4 rounded-xl">
                                <CheckCircle size={24} className="shrink-0 text-blue-600 mt-0.5" />
                                <div className="text-sm">
                                    <p className="font-bold text-gray-900 mb-1">
                                        Accept quote from {selectedQuote?.providerId?.businessName || 'this technician'}?
                                    </p>
                                    <p className="text-gray-600 leading-relaxed">
                                        Estimated repair quote is <span className="font-bold text-gray-900">₹{selectedQuote?.estimatedTotal?.toLocaleString()}</span> (paid after repair completion). Other quotes will be automatically declined.
                                    </p>
                                </div>
                            </div>

                            {requiresTravelPay && (
                                <div className="bg-amber-50/90 border border-amber-200 rounded-xl p-3.5 space-y-2 text-xs">
                                    <div className="font-bold text-amber-950 flex items-center justify-between">
                                        <span>Booking Charges ({request.serviceMode || 'ONSITE'})</span>
                                        <span className="text-sm font-black text-amber-900">
                                            Payable Now: ₹{selectedTravelFee.toLocaleString()}
                                        </span>
                                    </div>
                                    <div className="flex justify-between text-amber-900">
                                        <span>Provider Onsite Travel Fee:</span>
                                        <span className="font-semibold">₹{selectedTravelFee.toLocaleString()}</span>
                                    </div>
                                    <div className="flex justify-between text-amber-800">
                                        <span>Estimated Repair Quote (payable later):</span>
                                        <span>₹{selectedQuote?.estimatedTotal?.toLocaleString()}</span>
                                    </div>
                                    <div className="pt-2 border-t border-amber-200/80 space-y-1.5">
                                        <label className="block text-[11px] font-bold text-amber-950">
                                            Select Payment Method for Travel Fee
                                        </label>
                                        <div className="grid grid-cols-2 gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setBookingPaymentMethod('ONLINE')}
                                                className={`p-2 rounded-lg border text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5 ${
                                                    bookingPaymentMethod === 'ONLINE'
                                                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                                                        : 'border-amber-200 bg-white text-gray-700'
                                                }`}
                                            >
                                                <CreditCard size={14} /> Razorpay / UPI
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setBookingPaymentMethod('WALLET')}
                                                className={`p-2 rounded-lg border text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5 ${
                                                    bookingPaymentMethod === 'WALLET'
                                                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                                                        : 'border-amber-200 bg-white text-gray-700'
                                                }`}
                                            >
                                                <Wallet size={14} /> Wallet (₹{walletBalance.toFixed(0)})
                                            </button>
                                        </div>
                                        {bookingPaymentMethod === 'WALLET' && walletBalance < selectedTravelFee && (
                                            <p className="text-[11px] text-rose-700 font-semibold">
                                                Insufficient wallet balance (shortfall: ₹{(selectedTravelFee - walletBalance).toFixed(2)}). Use Razorpay or top up your wallet.
                                            </p>
                                        )}
                                    </div>
                                </div>
                            )}

                            <div className="space-y-3 bg-gray-50/80 p-3.5 rounded-xl border border-gray-200/60">
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">Appointment Date</label>
                                    <input
                                        type="date"
                                        value={appointmentDate}
                                        onChange={(e) => setAppointmentDate(e.target.value)}
                                        className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs outline-none"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">Preferred Time Slot</label>
                                    <select
                                        value={timeSlot}
                                        onChange={(e) => setTimeSlot(e.target.value)}
                                        className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs outline-none"
                                    >
                                        <option value="09:00 AM - 11:00 AM">09:00 AM - 11:00 AM</option>
                                        <option value="11:00 AM - 01:00 PM">11:00 AM - 01:00 PM</option>
                                        <option value="02:00 PM - 04:00 PM">02:00 PM - 04:00 PM</option>
                                        <option value="04:00 PM - 06:00 PM">04:00 PM - 06:00 PM</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-1">Access / Service Instructions (Optional)</label>
                                    <input
                                        type="text"
                                        value={accessInstructions}
                                        onChange={(e) => setAccessInstructions(e.target.value)}
                                        placeholder="E.g. Call before arrival, ring doorbell #2"
                                        className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs outline-none"
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 mt-3">
                                <button
                                    onClick={() => setIsAcceptModalOpen(false)}
                                    className="px-5 py-2.5 rounded-xl font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors cursor-pointer text-sm"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={executeAcceptQuote}
                                    disabled={
                                        isAccepting ||
                                        (requiresTravelPay && bookingPaymentMethod === 'WALLET' && walletBalance < selectedTravelFee)
                                    }
                                    className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors disabled:opacity-50 cursor-pointer text-sm"
                                >
                                    {isAccepting ? <RefreshCw size={16} className="animate-spin" /> : <CheckCircle size={16} />}
                                    {requiresTravelPay ? `Pay ₹${selectedTravelFee.toLocaleString()} & Confirm` : 'Confirm Order'}
                                </button>
                            </div>
                        </div>
                    );
                })()}
            </Modal>

            {/* Decline Estimate Modal */}
            <Modal
                isOpen={isDeclineModalOpen}
                onClose={() => setIsDeclineModalOpen(false)}
                title="Decline Repair Estimate"
            >
                <div className="flex flex-col gap-4">
                    <div className="flex items-start gap-4 bg-red-50 text-red-900 p-4 rounded-xl">
                        <AlertCircle size={24} className="shrink-0 text-red-600 mt-0.5" />
                        <div className="text-sm">
                            <p className="font-bold text-gray-900 mb-1">Decline the updated repair estimate?</p>
                            {order?.charges?.diagnostic?.performed && (order?.charges?.diagnostic?.fee ?? 0) > 0 ? (
                                <p className="text-gray-700 leading-relaxed">
                                    Because detailed diagnostic work was performed, declining this estimate requires paying the snapshotted diagnostic fee of <span className="font-bold text-gray-900">₹{order.charges.diagnostic.fee.toLocaleString()}</span> before the order closes.
                                </p>
                            ) : (
                                <p className="text-gray-700 leading-relaxed">
                                    No detailed diagnostic work was performed (inspection only). No diagnostic fee applies (₹0) and the order will close immediately.
                                </p>
                            )}
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Reason for declining (Optional)</label>
                        <textarea
                            value={declineReason}
                            onChange={(e) => setDeclineReason(e.target.value)}
                            placeholder="E.g. Cost is higher than expected, decided not to repair..."
                            rows={3}
                            className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3 text-xs outline-none focus:ring-1 focus:ring-red-400"
                        />
                    </div>

                    <div className="flex justify-end gap-3 mt-2">
                        <button
                            onClick={() => setIsDeclineModalOpen(false)}
                            className="px-5 py-2 rounded-xl text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 cursor-pointer"
                        >
                            Back
                        </button>
                        <button
                            onClick={() => handleEstimateDecision('DECLINE')}
                            disabled={isSubmittingDecision}
                            className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-red-600 hover:bg-red-700 cursor-pointer disabled:opacity-50"
                        >
                            {isSubmittingDecision ? 'Declining...' : 'Confirm Decline'}
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Continue to Pay Modal */}
            <Modal
                isOpen={isPaymentModalOpen}
                onClose={() => setIsPaymentModalOpen(false)}
                title="Complete Service Payment"
            >
                <div className="flex flex-col gap-4">
                    <div className="bg-blue-50/80 p-4 rounded-xl border border-blue-100 flex justify-between items-center">
                        <div>
                            <p className="text-xs text-gray-500 font-medium">Total Amount Due</p>
                            <p className="text-2xl font-black text-gray-900">₹{totalBillAmount.toLocaleString()}</p>
                        </div>
                        <div className="text-right">
                            <span className="text-xs font-bold text-blue-700 bg-blue-100 px-3 py-1 rounded-full">
                                #{order?.orderNumber}
                            </span>
                        </div>
                    </div>

                    {paymentFailure?.hasFailed && (
                        <div className="bg-red-50 border border-red-200 rounded-xl p-3 flex items-start gap-2.5 text-xs text-red-800">
                            <AlertCircle size={16} className="text-red-600 shrink-0 mt-0.5" />
                            <div className="flex-1">
                                <span className="font-bold block text-red-900">Previous Attempt Failed</span>
                                <span>{paymentFailure.reason}</span>
                            </div>
                        </div>
                    )}

                    <div className="space-y-2">
                        <label className="block text-xs font-bold text-gray-700">Select Payment Method</label>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <button
                                type="button"
                                onClick={() => setPaymentMethod('ONLINE')}
                                className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${
                                    paymentMethod === 'ONLINE'
                                        ? 'border-blue-600 bg-blue-50 text-blue-700 font-bold shadow-2xs'
                                        : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                                }`}
                            >
                                <CreditCard size={18} className="mx-auto mb-1" />
                                <span className="text-xs">Card / NetBanking</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setPaymentMethod('UPI')}
                                className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${
                                    paymentMethod === 'UPI'
                                        ? 'border-blue-600 bg-blue-50 text-blue-700 font-bold shadow-2xs'
                                        : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                                }`}
                            >
                                <DollarSign size={18} className="mx-auto mb-1" />
                                <span className="text-xs">UPI / GPay</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setPaymentMethod('WALLET')}
                                className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${
                                    paymentMethod === 'WALLET'
                                        ? 'border-blue-600 bg-blue-50 text-blue-700 font-bold shadow-2xs'
                                        : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                                }`}
                            >
                                <Wallet size={18} className="mx-auto mb-1" />
                                <span className="text-xs">AtHand Wallet</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setPaymentMethod('CASH')}
                                className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${
                                    paymentMethod === 'CASH'
                                        ? 'border-blue-600 bg-blue-50 text-blue-700 font-bold shadow-2xs'
                                        : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                                }`}
                            >
                                <CheckCircle2 size={18} className="mx-auto mb-1" />
                                <span className="text-xs">Cash on Delivery</span>
                            </button>
                        </div>

                        {paymentMethod === 'WALLET' && (
                            <div className={`p-3.5 rounded-xl border text-xs transition-all ${
                                (customerWallet?.balance ?? 0) >= totalBillAmount
                                    ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                                    : 'bg-amber-50/90 border-amber-200 text-amber-900'
                            }`}>
                                <div className="flex items-center justify-between mb-1">
                                    <span className="font-semibold flex items-center gap-1.5">
                                        <Wallet size={15} className="text-blue-600" /> Available Wallet Balance
                                    </span>
                                    <span className="font-bold text-sm">₹{(customerWallet?.balance ?? 0).toFixed(2)}</span>
                                </div>
                                {(customerWallet?.balance ?? 0) < totalBillAmount ? (
                                    <div className="mt-2 pt-2 border-t border-amber-200 flex items-center justify-between">
                                        <span className="text-rose-700 font-medium">
                                            Shortfall: <strong>₹{(totalBillAmount - (customerWallet?.balance ?? 0)).toFixed(2)}</strong>
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => navigate('/account/wallet')}
                                            className="font-bold text-blue-700 hover:underline cursor-pointer"
                                        >
                                            Top up wallet &rarr;
                                        </button>
                                    </div>
                                ) : (
                                    <p className="text-[11px] text-emerald-700 mt-1">
                                        ₹{totalBillAmount.toFixed(2)} will be debited from your wallet balance instantly.
                                    </p>
                                )}
                            </div>
                        )}
                    </div>

                    <div className="flex justify-end gap-3 mt-3">
                        <button
                            onClick={() => setIsPaymentModalOpen(false)}
                            className="px-5 py-2.5 rounded-xl font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors cursor-pointer text-sm"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={() => handleProcessPayment()}
                            disabled={isPaying || (paymentMethod === 'WALLET' && (customerWallet?.balance ?? 0) < totalBillAmount)}
                            className="flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-bold text-white bg-black hover:bg-gray-800 transition-colors disabled:opacity-50 cursor-pointer text-sm shadow-xs"
                        >
                            {isPaying ? (
                                <RefreshCw size={16} className="animate-spin" />
                            ) : paymentFailure?.hasFailed ? (
                                <RotateCcw size={16} />
                            ) : (
                                <CheckCircle size={16} />
                            )}
                            {paymentMethod === 'WALLET' && (customerWallet?.balance ?? 0) < totalBillAmount
                                ? 'Insufficient Balance'
                                : paymentFailure?.hasFailed
                                ? 'Retry Payment'
                                : `Pay ₹${totalBillAmount.toLocaleString()}`}
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Full-Size Image Preview Modal */}
            <Modal
                isOpen={isImagePreviewOpen}
                onClose={() => setIsImagePreviewOpen(false)}
                title={request.title}
            >
                <div className="flex flex-col items-center gap-4">
                    <div className="max-h-[70vh] rounded-2xl overflow-hidden bg-black/5 flex items-center justify-center">
                        <img
                            src={activePhoto}
                            alt={request.title}
                            className="max-h-[65vh] w-auto object-contain rounded-xl"
                        />
                    </div>
                    {mediaUrls.length > 1 && (
                        <div className="flex gap-2 overflow-x-auto p-1">
                            {mediaUrls.map((url, idx) => (
                                <button
                                    key={idx}
                                    onClick={() => setActiveImageIndex(idx)}
                                    className={`w-14 h-14 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer ${
                                        activeImageIndex === idx ? 'border-blue-600 ring-2 ring-blue-300' : 'border-gray-200'
                                    }`}
                                >
                                    <img src={url} alt={`Preview ${idx + 1}`} className="w-full h-full object-cover" />
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </Modal>

            {orderDbId && order && (
                <>
                    <ChatDrawer
                        isOpen={isChatOpen}
                        onClose={() => setIsChatOpen(false)}
                        contextType="ORDER"
                        contextId={orderDbId}
                        title={providerName}
                        subtitle={`Order #${order.orderNumber}`}
                    />
                    <CreateTicketModal
                        isOpen={isRaiseTicketOpen}
                        onClose={() => setIsRaiseTicketOpen(false)}
                        reporterRole="CUSTOMER"
                        defaultCategory="ORDER"
                        defaultReferenceId={orderDbId}
                        defaultSubject={`Issue with Order #${order.orderNumber}`}
                        onCreated={(ticket) => navigate(`/account/tickets/${ticket.id}`)}
                    />
                </>
            )}
        </div>
    );
};

export default ServiceRequestDetailPage;
