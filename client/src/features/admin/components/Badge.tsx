interface BadgeProps{
    text: string;
    type: string;
}

const Badge = ({ text, type }:BadgeProps) => {
  const styles: Record<string, string> = {
    provider: 'bg-blue-100 text-blue-700',
    transaction: 'bg-indigo-100 text-indigo-700',
    order: 'bg-purple-100 text-purple-700',
    system: 'bg-gray-200 text-gray-700',
    payout: 'bg-blue-100 text-blue-700',
    security: 'bg-red-100 text-red-700',
    pending: 'bg-amber-100 text-amber-800',
    approved: 'bg-green-100 text-green-700',
    blocked: 'bg-red-100 text-red-700',
    refunded: 'bg-rose-100 text-rose-700',
    active: 'bg-sky-100 text-sky-700',
    completed: 'bg-green-100 text-green-700',
    scheduled: 'bg-gray-200 text-gray-700',
    success: 'bg-green-100 text-green-700',
    investigating: 'bg-red-100 text-red-700',
  };

  return (
    <span className={`px-2.5 py-1 text-xs font-medium rounded-md ${styles[type.toLowerCase()] || styles.system}`}>
      {text}
    </span>
  );
};

export default Badge