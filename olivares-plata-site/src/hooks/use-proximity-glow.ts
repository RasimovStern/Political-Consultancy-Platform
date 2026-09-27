import { useEffect, useRef } from "react"

/**
 * Sets --glow (0…1) on the element as the pointer approaches it: 1 on top of it, 0 at `radius` px from the edge of its mark (first svg inside, else the element).
 * Mouse and trackpad only; touch and keyboard use :active / :focus-visible in CSS (.logo-glow).
 */
export function useProximityGlow<T extends HTMLElement>(radius = 180) {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || !window.matchMedia?.("(hover: hover) and (pointer: fine)").matches) return
    let raf = 0, x = -1e4, y = -1e4
    const paint = () => {
      raf = 0
      const r = (el.querySelector("svg") ?? el).getBoundingClientRect()   // distance to the mark itself, not the wordmark
      const dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom)
      const p = Math.max(0, 1 - Math.hypot(dx, dy) / radius)
      el.style.setProperty("--glow", (p * p * (3 - 2 * p)).toFixed(3))   // smoothstep: soft far away, quick near
    }
    const move = (e: PointerEvent) => { x = e.clientX; y = e.clientY; if (!raf) raf = requestAnimationFrame(paint) }
    const away = () => { x = y = -1e4; if (!raf) raf = requestAnimationFrame(paint) }
    window.addEventListener("pointermove", move, { passive: true })
    document.documentElement.addEventListener("pointerleave", away)
    return () => {
      window.removeEventListener("pointermove", move)
      document.documentElement.removeEventListener("pointerleave", away)
      cancelAnimationFrame(raf)
    }
  }, [radius])
  return ref
}
