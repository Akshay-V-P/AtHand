import type { DocumentVerificationStatus } from "@/shared/enums/DocumentVerificationStatus";

export type RequiredBadgeStatus = DocumentVerificationStatus | "REQUIRED";

interface RequiredBadgeProps {
  badge?: RequiredBadgeStatus;
}

const BADGE_STYLES: Record<RequiredBadgeStatus, string> = {
  APPROVED: "text-green-600 bg-green-50",
  REJECTED: "text-red-600 bg-red-50",
  PENDING: "text-yellow-600 bg-yellow-50",
  REQUIRED: "text-[#545CEB] bg-blue-50",
};

const RequiredBadge = ({ badge }: RequiredBadgeProps) => {
  const badgeKey: RequiredBadgeStatus = badge ?? "REQUIRED";

  return (
    <span
      className={`text-[10px] font-bold tracking-wider px-2 py-1 rounded uppercase ${BADGE_STYLES[badgeKey]}`}
    >
      {badge || "Required"}
    </span>
  );
};

export default RequiredBadge;