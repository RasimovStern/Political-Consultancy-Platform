'use client'

import { useRef } from "react"
import { motion, useScroll, useTransform } from 'framer-motion'
import { ArrowDown } from "lucide-react"
import { cn } from "@/lib/utils";

export type FeatureSection = {
    id: number
    title: string
    description: string
    imageUrl: string
    reverse: boolean
}

// Original demo content: rendered when no props are passed.
const DEFAULT_SECTIONS: FeatureSection[] = [
    {
        id: 1,
        title: "Feature 1",
        description: "Lorem ipsum, dolor sit amet consectetur adipisicing elit. Ab maxime sequi, pariatur illum, adipisci ullam optio quod tempora necessitatibus consectetur eaque deleniti id totam possimus unde dolorum inventore incidunt. Ea.",
        imageUrl: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=800&q=80&fm=jpg&fit=crop',
        reverse: false
    },
    {
        id: 2,
        title: "Feature 2",
        description: "Lorem ipsum, dolor sit amet consectetur adipisicing elit. Ab maxime sequi, pariatur illum, adipisci ullam optio quod tempora necessitatibus consectetur eaque deleniti id totam possimus unde dolorum inventore incidunt. Ea.",
        imageUrl: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=800&q=80&fm=jpg&fit=crop',
        reverse: true
    },
    {
        id: 3,
        title: "Feature 3",
        description: "Lorem ipsum, dolor sit amet consectetur adipisicing elit. Ab maxime sequi, pariatur illum, adipisci ullam optio quod tempora necessitatibus consectetur eaque deleniti id totam possimus unde dolorum inventore incidunt. Ea.",
        imageUrl: 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?w=800&q=80&fm=jpg&fit=crop',
        reverse: false
    }
]

/** One row. Hooks live here (one set per row) instead of inside a .map(), per the Rules of Hooks. */
function FeatureRow({ section }: { section: FeatureSection }) {
    const ref = useRef<HTMLDivElement>(null)
    const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center start"] })
    const opacityContent = useTransform(scrollYProgress, [0, 0.7], [0, 1])
    const clipProgress = useTransform(scrollYProgress, [0, 0.7], ["inset(0 100% 0 0)", "inset(0 0% 0 0)"])
    const translateContent = useTransform(scrollYProgress, [0, 1], [-50, 0])

    return (
        <div
            ref={ref}
            className={cn(
                "flex min-h-screen flex-col items-center justify-center gap-10 py-20 md:h-screen md:flex-row md:gap-40 md:py-0",
                section.reverse && "md:flex-row-reverse"
            )}
        >
            <motion.div style={{ y: translateContent }}>
                <div className="max-w-sm text-5xl md:text-6xl">{section.title}</div>
                <motion.p style={{ y: translateContent }} className="mt-10 max-w-sm text-white/70">
                    {section.description}
                </motion.p>
            </motion.div>
            <motion.div style={{ opacity: opacityContent, clipPath: clipProgress }} className="relative">
                <img src={section.imageUrl} className="size-72 object-cover md:size-80" alt={section.title} />
            </motion.div>
        </div>
    )
}

type Props = {
    sections?: FeatureSection[]
    /** Show the demo's full-screen intro and "The End" screens. On by default to match the original. */
    showIntro?: boolean
    showOutro?: boolean
    className?: string
}

export const Component = ({ sections = DEFAULT_SECTIONS, showIntro = true, showOutro = true, className }: Props) => {
  return (
    <div className={className}>
      {showIntro && (
        <div className='min-h-screen w-full flex flex-col items-center justify-center'>
          <h1 className='text-6xl max-w-2xl text-center'>PARALLAX SCROLL FEATURE SECTION</h1>
          <p className='mt-20 flex items-center gap-1.5 text-sm'>SCROLL <ArrowDown size={15} /></p>
        </div>
      )}
      <div className="flex flex-col px-6 md:px-0">
        {sections.map(section => <FeatureRow key={section.id} section={section} />)}
      </div>
      {showOutro && (
        <div className='min-h-screen w-full flex flex-col items-center justify-center'>
          <h1 className='text-8xl'>The End</h1>
        </div>
      )}
    </div>
  );
};
