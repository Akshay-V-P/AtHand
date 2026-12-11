import type {
    AdminFinanceReportData,
    CommissionLedgerItem,
    FinanceReportScope,
    TopProviderItem,
    TopProvidersSortBy,
} from "../types/finance";

export interface FinanceReportMeta {
    periodLabel: string;
    scope: FinanceReportScope;
    ledgerSearch?: string;
    statusFilter?: string;
    selectedProviderName?: string;
    providerSearch?: string;
    providerSortBy?: TopProvidersSortBy;
}

const SORT_LABELS: Record<TopProvidersSortBy, string> = {
    providerEarnings: "Provider Earnings",
    commissionAmount: "Commission Earned",
    grossAmount: "Gross Volume",
    totalOrders: "Settled Orders",
};

const SCOPE_LABELS: Record<FinanceReportScope, string> = {
    all: "Full Financial Report (Summary, Order Ledger & Top Providers)",
    ledger: "Order Commission Ledger Report",
    providers: "Top Earning Providers Report",
};

const CHARGE_TYPE_LABELS: Record<string, string> = {
    ORDER_PAYMENT: "Order",
    TRAVEL_FEE: "Travel Fee",
    DIAGNOSTIC_FEE: "Diagnostic",
};

const STATUS_LABELS: Record<string, { label: string; className: string }> = {
    ALLOCATED: { label: "Allocated", className: "badge-allocated" },
    REFUNDED: { label: "Refunded", className: "badge-refunded" },
    PARTIALLY_REFUNDED: { label: "Partial Refund", className: "badge-partial" },
};

const escapeHtml = (value: unknown): string => {
    if (value === null || value === undefined) return "";
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
};

const formatInr = (value: number | undefined): string =>
    `₹${Number(value || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

const formatDateTime = (dateStr?: string): string => {
    if (!dateStr) return "—";
    const parsed = new Date(dateStr);
    if (Number.isNaN(parsed.getTime())) return escapeHtml(dateStr);
    return new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    }).format(parsed);
};

const buildFilterChips = (meta: FinanceReportMeta): string => {
    const chips: string[] = [`Period: ${meta.periodLabel}`];

    if (meta.scope !== "providers") {
        if (meta.selectedProviderName) {
            chips.push(`Provider: ${meta.selectedProviderName}`);
        }
        if (meta.statusFilter) {
            const label = STATUS_LABELS[meta.statusFilter]?.label || meta.statusFilter;
            chips.push(`Status: ${label}`);
        }
        if (meta.ledgerSearch?.trim()) {
            chips.push(`Ledger Search: "${meta.ledgerSearch.trim()}"`);
        }
    }

    if (meta.scope !== "ledger") {
        if (meta.providerSearch?.trim()) {
            chips.push(`Provider Search: "${meta.providerSearch.trim()}"`);
        }
        if (meta.providerSortBy) {
            chips.push(`Ranked By: ${SORT_LABELS[meta.providerSortBy] || meta.providerSortBy}`);
        }
    }

    return chips
        .map((chip) => `<span class="filter-chip">${escapeHtml(chip)}</span>`)
        .join("");
};

const buildLedgerSectionHtml = (
    items: CommissionLedgerItem[],
    total: number,
    truncated: boolean
): string => {
    const totals = items.reduce(
        (acc, item) => {
            acc.gross += Number(item.grossAmount || 0);
            acc.commission += Number(item.commissionAmount || 0);
            acc.provider += Number(item.providerEarnings || 0);
            acc.refunded += Number(item.refundedAmount || 0);
            return acc;
        },
        { gross: 0, commission: 0, provider: 0, refunded: 0 }
    );

    const rowsHtml =
        items.length === 0
            ? `<tr><td colspan="11" class="empty-cell">No ledger transactions matched the selected filters.</td></tr>`
            : items
                  .map((item) => {
                      const statusMeta = STATUS_LABELS[item.status] || {
                          label: item.status || "Unknown",
                          className: "badge-neutral",
                      };
                      const chargeLabel =
                          CHARGE_TYPE_LABELS[item.chargeType || "ORDER_PAYMENT"] ||
                          item.chargeType ||
                          "Order";

                      const hasPartsOrLabour =
                          item.partsAmount !== undefined || item.labourAmount !== undefined;
                      const partsLabourSub = hasPartsOrLabour
                          ? `<div class="sub-text">P: ${formatInr(item.partsAmount)} | L: ${formatInr(item.labourAmount)}</div>`
                          : "";
                      const commRateSub =
                          item.partsCommissionPercentage !== undefined
                              ? `<div class="sub-text">L: ${escapeHtml(item.labourCommissionPercentage ?? item.commissionPercentage)}% | P: ${escapeHtml(item.partsCommissionPercentage)}%</div>`
                              : "";
                      const commAmtSub =
                          item.partsCommissionAmount !== undefined ||
                          item.labourCommissionAmount !== undefined
                              ? `<div class="sub-text">P: ${formatInr(item.partsCommissionAmount)} | L: ${formatInr(item.labourCommissionAmount)}</div>`
                              : "";

                      return `
                        <tr>
                            <td class="mono fw-600">#${escapeHtml(item.orderNumber || item.orderId)}</td>
                            <td>${escapeHtml(chargeLabel)}</td>
                            <td>${escapeHtml(item.categoryName || "General")}</td>
                            <td class="mono">${escapeHtml(item.paymentMethod)}</td>
                            <td class="text-right fw-600">
                                <div>${formatInr(item.grossAmount)}</div>
                                ${partsLabourSub}
                            </td>
                            <td class="text-right text-indigo">
                                <div>${escapeHtml(item.commissionPercentage)}%</div>
                                ${commRateSub}
                            </td>
                            <td class="text-right fw-600 text-emerald">
                                <div>+${formatInr(item.commissionAmount)}</div>
                                ${commAmtSub}
                            </td>
                            <td class="text-right fw-600 text-blue">${formatInr(item.providerEarnings)}</td>
                            <td class="text-right ${item.refundedAmount > 0 ? "text-rose fw-600" : "text-muted"}">
                                ${item.refundedAmount > 0 ? formatInr(item.refundedAmount) : "—"}
                            </td>
                            <td><span class="badge ${statusMeta.className}">${escapeHtml(statusMeta.label)}</span></td>
                            <td class="nowrap text-muted">${formatDateTime(item.createdAt)}</td>
                        </tr>
                    `;
                  })
                  .join("");

    const footerHtml =
        items.length > 0
            ? `
                <tfoot>
                    <tr class="totals-row">
                        <td colspan="4">Exported Totals (${items.length} of ${total} matching)</td>
                        <td class="text-right">${formatInr(totals.gross)}</td>
                        <td class="text-right">—</td>
                        <td class="text-right text-emerald">+${formatInr(totals.commission)}</td>
                        <td class="text-right text-blue">${formatInr(totals.provider)}</td>
                        <td class="text-right text-rose">${totals.refunded > 0 ? formatInr(totals.refunded) : "—"}</td>
                        <td colspan="2"></td>
                    </tr>
                </tfoot>
            `
            : "";

    const truncatedBanner = truncated
        ? `<div class="notice-banner">Showing the latest ${items.length.toLocaleString("en-IN")} of ${total.toLocaleString("en-IN")} matching ledger records. Narrow your period or search filters to export the remaining entries.</div>`
        : "";

    return `
        <section class="report-section">
            <div class="section-header">
                <h2>Platform Order Commission Ledger</h2>
                <span class="section-count">${items.length.toLocaleString("en-IN")} / ${total.toLocaleString("en-IN")} records</span>
            </div>
            ${truncatedBanner}
            <table>
                <thead>
                    <tr>
                        <th>Order #</th>
                        <th>Charge</th>
                        <th>Category</th>
                        <th>Method</th>
                        <th class="text-right">Gross Amount</th>
                        <th class="text-right">Comm %</th>
                        <th class="text-right">Platform Take</th>
                        <th class="text-right">Provider Net</th>
                        <th class="text-right">Refunded</th>
                        <th>Status</th>
                        <th>Date</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsHtml}
                </tbody>
                ${footerHtml}
            </table>
        </section>
    `;
};

const buildProvidersSectionHtml = (
    items: TopProviderItem[],
    total: number,
    truncated: boolean
): string => {
    const totals = items.reduce(
        (acc, p) => {
            acc.orders += Number(p.totalOrders || 0);
            acc.gross += Number(p.totalGrossAmount || 0);
            acc.provider += Number(p.totalProviderEarnings || 0);
            acc.commission += Number(p.totalCommissionAmount || 0);
            acc.refunded += Number(p.totalRefundedAmount || 0);
            return acc;
        },
        { orders: 0, gross: 0, provider: 0, commission: 0, refunded: 0 }
    );

    const rowsHtml =
        items.length === 0
            ? `<tr><td colspan="7" class="empty-cell">No provider earnings matched the selected filters.</td></tr>`
            : items
                  .map((provider, idx) => {
                      const details = [provider.contactPerson, provider.city, provider.email]
                          .filter(Boolean)
                          .map((v) => escapeHtml(v))
                          .join(" • ");

                      return `
                        <tr>
                            <td class="fw-600">#${idx + 1}</td>
                            <td>
                                <div class="fw-600">${escapeHtml(provider.businessName)}</div>
                                <div class="sub-text">${details || escapeHtml(provider.providerId)}</div>
                            </td>
                            <td class="text-right fw-600">${provider.totalOrders.toLocaleString("en-IN")}</td>
                            <td class="text-right fw-600">${formatInr(provider.totalGrossAmount)}</td>
                            <td class="text-right fw-600 text-blue">${formatInr(provider.totalProviderEarnings)}</td>
                            <td class="text-right fw-600 text-emerald">
                                <div>+${formatInr(provider.totalCommissionAmount)}</div>
                                <div class="sub-text">Avg ${escapeHtml(provider.effectiveCommissionRate)}% take</div>
                            </td>
                            <td class="text-right ${provider.totalRefundedAmount > 0 ? "text-rose fw-600" : "text-muted"}">
                                ${provider.totalRefundedAmount > 0 ? formatInr(provider.totalRefundedAmount) : "—"}
                            </td>
                        </tr>
                    `;
                  })
                  .join("");

    const footerHtml =
        items.length > 0
            ? `
                <tfoot>
                    <tr class="totals-row">
                        <td colspan="2">Exported Totals (${items.length} of ${total} providers)</td>
                        <td class="text-right">${totals.orders.toLocaleString("en-IN")}</td>
                        <td class="text-right">${formatInr(totals.gross)}</td>
                        <td class="text-right text-blue">${formatInr(totals.provider)}</td>
                        <td class="text-right text-emerald">+${formatInr(totals.commission)}</td>
                        <td class="text-right text-rose">${totals.refunded > 0 ? formatInr(totals.refunded) : "—"}</td>
                    </tr>
                </tfoot>
            `
            : "";

    const truncatedBanner = truncated
        ? `<div class="notice-banner">Showing the top ${items.length.toLocaleString("en-IN")} of ${total.toLocaleString("en-IN")} matching providers.</div>`
        : "";

    return `
        <section class="report-section">
            <div class="section-header">
                <h2>Top Earning Providers</h2>
                <span class="section-count">${items.length.toLocaleString("en-IN")} / ${total.toLocaleString("en-IN")} providers</span>
            </div>
            ${truncatedBanner}
            <table>
                <thead>
                    <tr>
                        <th style="width: 52px;">Rank</th>
                        <th>Provider Details</th>
                        <th class="text-right">Settled Orders</th>
                        <th class="text-right">Gross Volume</th>
                        <th class="text-right">Provider Net</th>
                        <th class="text-right">Platform Commission</th>
                        <th class="text-right">Refunded</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsHtml}
                </tbody>
                ${footerHtml}
            </table>
        </section>
    `;
};

/**
 * Opens a blank print window synchronously inside the user click handler so
 * async API calls do not trigger browser pop-up blockers.
 */
export function openFinanceReportPrintWindow(): Window | null {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
        return null;
    }

    printWindow.document.write(`
        <!doctype html>
        <html>
            <head>
                <title>Generating AtHand Financial Report...</title>
                <style>
                    body {
                        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        min-height: 100vh;
                        margin: 0;
                        color: #334155;
                        background: #f8fafc;
                    }
                    .box {
                        text-align: center;
                        padding: 28px 36px;
                        background: #ffffff;
                        border: 1px solid #e2e8f0;
                        border-radius: 14px;
                    }
                    .title { font-size: 16px; font-weight: 700; color: #0f172a; }
                    .sub { font-size: 13px; color: #64748b; margin-top: 6px; }
                </style>
            </head>
            <body>
                <div class="box">
                    <div class="title">Preparing AtHand Financial Report...</div>
                    <div class="sub">Fetching transaction data for PDF export. Please wait.</div>
                </div>
            </body>
        </html>
    `);
    printWindow.document.close();

    return printWindow;
}

/**
 * Renders the fetched financial report into the pre-opened print window and
 * invokes the browser print / Save as PDF dialog.
 */
export function renderFinanceReportToPrintWindow(
    printWindow: Window,
    report: AdminFinanceReportData,
    meta: FinanceReportMeta
): void {
    const { summary } = report;
    const netMargin =
        summary.totalGrossAmount > 0
            ? ((summary.totalCommissionAmount / summary.totalGrossAmount) * 100).toFixed(1)
            : "0.0";

    const hasPartsOrLabour =
        Boolean(summary.totalPartsAmount) || Boolean(summary.totalLabourAmount);
    const hasPartsOrLabourComm =
        Boolean(summary.totalPartsCommissionAmount) ||
        Boolean(summary.totalLabourCommissionAmount);

    const ledgerHtml = report.ledger
        ? buildLedgerSectionHtml(
              report.ledger.items,
              report.ledger.total,
              report.ledger.truncated
          )
        : "";

    const providersHtml = report.topProviders
        ? buildProvidersSectionHtml(
              report.topProviders.items,
              report.topProviders.total,
              report.topProviders.truncated
          )
        : "";

    const html = `
        <!doctype html>
        <html>
            <head>
                <meta charset="utf-8" />
                <title>AtHand Financial Report - ${escapeHtml(meta.periodLabel)}</title>
                <style>
                    @page {
                        size: A4 landscape;
                        margin: 12mm;
                    }
                    * { box-sizing: border-box; }
                    body {
                        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                        color: #0f172a;
                        margin: 0;
                        padding: 20px 24px;
                        font-size: 11px;
                        line-height: 1.45;
                        -webkit-print-color-adjust: exact;
                        print-color-adjust: exact;
                    }
                    .report-header {
                        display: flex;
                        justify-content: space-between;
                        align-items: flex-start;
                        border-bottom: 2px solid #0f172a;
                        padding-bottom: 14px;
                        margin-bottom: 16px;
                        gap: 16px;
                    }
                    .brand-title {
                        font-size: 20px;
                        font-weight: 800;
                        letter-spacing: -0.02em;
                    }
                    .brand-dot { color: #dc2626; }
                    .report-subtitle {
                        font-size: 12px;
                        color: #475569;
                        margin-top: 3px;
                        font-weight: 600;
                    }
                    .meta-right {
                        text-align: right;
                        font-size: 11px;
                        color: #475569;
                    }
                    .meta-right strong { color: #0f172a; }
                    .filter-strip {
                        display: flex;
                        flex-wrap: wrap;
                        gap: 6px;
                        margin-bottom: 16px;
                    }
                    .filter-chip {
                        display: inline-block;
                        padding: 3px 9px;
                        border-radius: 999px;
                        background: #f1f5f9;
                        border: 1px solid #cbd5e1;
                        color: #334155;
                        font-size: 10px;
                        font-weight: 600;
                    }
                    .kpi-grid {
                        display: grid;
                        grid-template-columns: repeat(4, minmax(0, 1fr));
                        gap: 10px;
                        margin-bottom: 20px;
                    }
                    .kpi-card {
                        border: 1px solid #e2e8f0;
                        border-radius: 10px;
                        padding: 10px 12px;
                        background: #f8fafc;
                    }
                    .kpi-label {
                        font-size: 10px;
                        font-weight: 700;
                        text-transform: uppercase;
                        letter-spacing: 0.04em;
                        color: #64748b;
                    }
                    .kpi-value {
                        font-size: 16px;
                        font-weight: 800;
                        color: #0f172a;
                        margin-top: 4px;
                    }
                    .kpi-sub {
                        font-size: 10px;
                        color: #475569;
                        margin-top: 3px;
                    }
                    .report-section {
                        margin-top: 18px;
                    }
                    .section-header {
                        display: flex;
                        justify-content: space-between;
                        align-items: baseline;
                        margin-bottom: 8px;
                    }
                    .section-header h2 {
                        font-size: 14px;
                        font-weight: 800;
                        margin: 0;
                        color: #0f172a;
                    }
                    .section-count {
                        font-size: 11px;
                        color: #64748b;
                        font-weight: 600;
                    }
                    .notice-banner {
                        margin-bottom: 8px;
                        padding: 7px 10px;
                        border-radius: 6px;
                        background: #fef3c7;
                        border: 1px solid #fcd34d;
                        color: #92400e;
                        font-size: 10px;
                        font-weight: 600;
                    }
                    table {
                        width: 100%;
                        border-collapse: collapse;
                        font-size: 10.5px;
                    }
                    thead { display: table-header-group; }
                    tr { break-inside: avoid; }
                    th {
                        text-align: left;
                        padding: 8px 7px;
                        background: #f1f5f9;
                        border-top: 1px solid #cbd5e1;
                        border-bottom: 1px solid #cbd5e1;
                        color: #475569;
                        font-size: 9.5px;
                        font-weight: 700;
                        text-transform: uppercase;
                        letter-spacing: 0.04em;
                    }
                    td {
                        padding: 7px;
                        border-bottom: 1px solid #e2e8f0;
                        vertical-align: top;
                    }
                    tfoot .totals-row td {
                        background: #f8fafc;
                        border-top: 2px solid #94a3b8;
                        border-bottom: 2px solid #94a3b8;
                        font-weight: 800;
                        color: #0f172a;
                    }
                    .empty-cell {
                        text-align: center;
                        padding: 20px;
                        color: #64748b;
                    }
                    .text-right { text-align: right; }
                    .nowrap { white-space: nowrap; }
                    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10px; }
                    .fw-600 { font-weight: 600; }
                    .sub-text { font-size: 9.5px; color: #64748b; font-weight: 400; margin-top: 1px; }
                    .text-muted { color: #64748b; }
                    .text-indigo { color: #4338ca; }
                    .text-emerald { color: #047857; }
                    .text-blue { color: #1d4ed8; }
                    .text-rose { color: #be123c; }
                    .badge {
                        display: inline-block;
                        padding: 2px 7px;
                        border-radius: 999px;
                        font-size: 9.5px;
                        font-weight: 700;
                        white-space: nowrap;
                    }
                    .badge-allocated { background: #d1fae5; color: #065f46; }
                    .badge-refunded { background: #ffe4e6; color: #9f1239; }
                    .badge-partial { background: #fef3c7; color: #92400e; }
                    .badge-neutral { background: #f1f5f9; color: #334155; }
                    .report-footer {
                        margin-top: 24px;
                        padding-top: 10px;
                        border-top: 1px solid #e2e8f0;
                        display: flex;
                        justify-content: space-between;
                        font-size: 10px;
                        color: #64748b;
                    }
                    @media print {
                        body { padding: 0; }
                    }
                </style>
            </head>
            <body>
                <header class="report-header">
                    <div>
                        <div class="brand-title">At<span class="brand-dot">.</span>Hand Financial Report</div>
                        <div class="report-subtitle">${escapeHtml(SCOPE_LABELS[meta.scope])}</div>
                    </div>
                    <div class="meta-right">
                        <div><strong>Period:</strong> ${escapeHtml(meta.periodLabel)}</div>
                        <div><strong>Generated:</strong> ${formatDateTime(report.generatedAt)}</div>
                        <div><strong>Settled Allocations:</strong> ${summary.totalAllocations.toLocaleString("en-IN")}</div>
                    </div>
                </header>

                <div class="filter-strip">
                    ${buildFilterChips(meta)}
                </div>

                <section class="kpi-grid">
                    <div class="kpi-card">
                        <div class="kpi-label">Gross Marketplace Volume</div>
                        <div class="kpi-value">${formatInr(summary.totalGrossAmount)}</div>
                        <div class="kpi-sub">
                            ${
                                hasPartsOrLabour
                                    ? `Parts: ${formatInr(summary.totalPartsAmount)} | Labour: ${formatInr(summary.totalLabourAmount)}`
                                    : `${summary.totalAllocations.toLocaleString("en-IN")} settled orders`
                            }
                        </div>
                    </div>
                    <div class="kpi-card">
                        <div class="kpi-label">Platform Commission Earned</div>
                        <div class="kpi-value text-emerald">${formatInr(summary.totalCommissionAmount)}</div>
                        <div class="kpi-sub">
                            ${
                                hasPartsOrLabourComm
                                    ? `Parts: ${formatInr(summary.totalPartsCommissionAmount)} | Labour: ${formatInr(summary.totalLabourCommissionAmount)} (${netMargin}%)`
                                    : `Avg take rate: ${netMargin}%`
                            }
                        </div>
                    </div>
                    <div class="kpi-card">
                        <div class="kpi-label">Provider Net Earnings</div>
                        <div class="kpi-value text-blue">${formatInr(summary.totalProviderEarnings)}</div>
                        <div class="kpi-sub">Distributed to provider wallets</div>
                    </div>
                    <div class="kpi-card">
                        <div class="kpi-label">Total Refunded Amount</div>
                        <div class="kpi-value text-rose">${formatInr(summary.totalRefundedAmount)}</div>
                        <div class="kpi-sub">Proportionally reversed</div>
                    </div>
                </section>

                ${ledgerHtml}
                ${providersHtml}

                <footer class="report-footer">
                    <span>AtHand Admin Management Suite — Confidential Financial Audit Report</span>
                    <span>Currency: INR (₹)</span>
                </footer>

                <script>
                    window.focus();
                    window.print();
                </script>
            </body>
        </html>
    `;

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
}
