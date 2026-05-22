type Status = 'draft' | 'sent' | 'paid' | 'cancelled';

const config: Record<Status, { label: string; classes: string }> = {
  draft: { label: 'Draft', classes: 'bg-slate-100 text-slate-600' },
  sent: { label: 'Sent', classes: 'bg-amber-100 text-amber-700' },
  paid: { label: 'Paid', classes: 'bg-green-100 text-green-700' },
  cancelled: { label: 'Cancelled', classes: 'bg-red-100 text-red-600' },
};

export default function StatusBadge({ status }: { status: Status }) {
  const { label, classes } = config[status] ?? config.draft;
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${classes}`}>
      {label}
    </span>
  );
}
