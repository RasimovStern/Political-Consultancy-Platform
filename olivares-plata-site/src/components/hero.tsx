import { useRef, type ReactNode } from "react"
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion"
import { cn } from "@/lib/utils"
import heroBg from "@/assets/hero-bg.jpg"

/**
 * The Figma hero, used on every page. The background moves at ~40% of scroll speed.
 * size="full" for Inicio, "compact" (~44vh) for inner pages so content starts on the first screen.
 */
export function Hero({ size = "compact", eyebrow, title, children }: {
  size?: "full" | "compact"; eyebrow?: string; title: ReactNode; children?: ReactNode
}) {
  const ref = useRef<HTMLElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] })
  const bgY = useTransform(scrollYProgress, [0, 1], ["0%", reduce ? "0%" : "40%"])
  const textY = useTransform(scrollYProgress, [0, 1], ["0%", reduce ? "0%" : "-25%"])
  const textOpacity = useTransform(scrollYProgress, [0, 0.8], [1, 0])

  return (
    <header id="hero" ref={ref}
      className={cn("relative isolate flex items-center justify-center overflow-hidden bg-night text-cream",
        size === "full" ? "min-h-[92vh]" : "min-h-[44vh] md:min-h-[46vh]")}>
      <motion.div aria-hidden style={{ y: bgY, backgroundImage: `url(${heroBg})` }}
        className="absolute inset-x-0 -top-[10%] -z-10 h-[125%] scale-105 bg-cover bg-center will-change-transform" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(6,10,38,.62)_0%,rgba(6,10,38,.35)_45%,rgba(6,10,38,.9)_100%)]" />
      <motion.div style={{ y: textY, opacity: textOpacity }}
        className="mx-auto grid max-w-4xl justify-items-center gap-4 px-5 pb-12 pt-32 text-center">
        {eyebrow && <span className="font-mono text-xs uppercase tracking-[.18em] text-sky">{eyebrow}</span>}
        <h1 className={cn("m-0 text-balance font-bold leading-[1.02] tracking-[-.02em]", size === "full" ? "text-4xl md:text-7xl" : "text-4xl md:text-6xl")}>{title}</h1>
        {children}
      </motion.div>
    </header>
  )
}
