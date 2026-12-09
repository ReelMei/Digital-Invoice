import { STATUS_LABELS } from '../Lib/Format';

const STYLES = {
  AWAITING_DEPOSIT: 'bg-[#f3f1e9] text-[#615e50]',
  IN_PRODUCTION: 'bg-[#eaf2ef] text-brand',
  READY: 'bg-[#eaf2ef] text-brand',
  PAID_IN_FULL: 'bg-brand text-white',
  DELIVERED: 'bg-[#eaf2ef] text-brand',
};

const DOT_STYLES = {
  AWAITING_DEPOSIT: 'bg-[#a59b78]',
  IN_PRODUCTION: 'bg-brand',
  READY: 'bg-brand',
  PAID_IN_FULL: 'bg-white',
  DELIVERED: 'bg-brand',
};

export default function StatusPill({ status }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-medium leading-none ${STYLES[status]}`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${DOT_STYLES[status]}`} />
      {STATUS_LABELS[status]}
    </span>
  );
}