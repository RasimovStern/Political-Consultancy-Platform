import { useEffect, useState } from "react"
import { LogoMark } from "@/components/logo"
import { cn } from "@/lib/utils"

const KEY = "op:intro:v1"

/** Once per browser session, and never under reduced motion. Storage can throw (private mode, sandbox): then play it. */
function shouldPlay() {
  if (typeof window === "undefined") return false
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false
  try { return !sessionStorage.getItem(KEY) } catch { return true }
}

/**
 * Opening sequence (≈2.3 s): the ring draws itself, the gold half-disc rises into it, the mark flares,
 * the name settles, then the curtain lifts off the page. The site renders underneath the whole time;
 * any click, tap or key skips straight to the lift.
 */
export function Intro() {
  const [phase, setPhase] = useState<"off" | "play" | "leave">(() => (shouldPlay() ? "play" : "off"))

  useEffect(() => {
    if (phase === "off") return
    try { sessionStorage.setItem(KEY, "1") } catch { /* storage unavailable: it may play again next load */ }
    const skip = () => setPhase("leave")
    const fallback = window.setTimeout(() => setPhase("off"), 3600)   // never trap the page if an animation event is lost
    window.addEventListener("pointerdown", skip, { once: true })
    window.addEventListener("keydown", skip, { once: true })
    window.addEventListener("wheel", skip, { once: true, passive: true })
    return () => {
      window.clearTimeout(fallback)
      window.removeEventListener("pointerdown", skip)
      window.removeEventListener("keydown", skip)
      window.removeEventListener("wheel", skip)
    }
  }, [phase])

  if (phase === "off") return null
  return (
    <div aria-hidden="true" className={cn("intro", phase === "leave" && "intro--leave")}
      onAnimationEnd={e => { if (e.target === e.currentTarget && e.animationName === "intro-out") setPhase("off") }}>
      <div className="intro__stage">
        <div className="intro__mark">
          <svg viewBox="0 0 48 48" className="intro__track" aria-hidden="true"><path d="M26 4.1A20 20 0 1 0 26 43.9" fill="none" strokeWidth="7" /></svg>
          <LogoMark size={112} />
        </div>
        <div className="intro__name">
          <span className="intro__word">OLIVARES PLATA</span>
          <span className="intro__tag">política | opinión pública | comunicación</span>
        </div>
        <span className="intro__line" />
      </div>
    </div>
  )
}
