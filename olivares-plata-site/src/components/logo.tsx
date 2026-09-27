/**
 * Olivares Plata mark, redrawn from the Figma draft: navy open ring + gold half-disc.
 * The parts carry classes (.logo-ring, .logo-disc) so the intro can draw them and the nav can light them.
 */
export function LogoMark({ size = 44, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className={className}>
      <path className="logo-ring" pathLength={1} d="M26 4.1A20 20 0 1 0 26 43.9" fill="none" stroke="#2E3A9C" strokeWidth="7" strokeLinecap="butt" />
      <path className="logo-disc" d="M29 8a16 16 0 0 1 0 32Z" fill="#F2CF3A" />
    </svg>
  )
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <a href="#inicio" className="flex items-center gap-3 no-underline" aria-label="Olivares Plata, inicio">
      <LogoMark size={compact ? 34 : 44} />
      <span className="grid leading-tight">
        <span className="text-[15px] font-semibold tracking-[.04em]">OLIVARES PLATA</span>
        {!compact && <span className="text-[11px] font-medium opacity-70">política | opinión pública | comunicación</span>}
      </span>
    </a>
  )
}
