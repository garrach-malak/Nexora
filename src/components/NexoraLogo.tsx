interface NexoraLogoProps {
  compact?: boolean;
}

export function NexoraLogo({ compact = false }: NexoraLogoProps) {
  return (
    <div className="flex items-center gap-2.5 shrink-0">
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="1" y="1" width="26" height="26" rx="2" className="fill-[#72516F]" />
        <rect x="5" y="5" width="7" height="18" className="fill-[#E9DDE8]" />
        <rect x="16" y="5" width="7" height="18" className="fill-[#D99AB5]" />
        <polygon points="12,5 16,13 16,23 12,15" className="fill-[#17141D]" />
      </svg>
      {!compact && (
        <span className="font-display text-lg font-bold tracking-tight text-[#28212C] dark:text-[#F2ECF3] whitespace-nowrap">
          NEXORA
        </span>
      )}
    </div>
  );
}
