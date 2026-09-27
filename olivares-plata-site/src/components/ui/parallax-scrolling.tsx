// src/components/ui/parallax-scrolling.tsx
'use client';

import React, { useEffect, useRef, type ReactNode } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from '@studio-freight/lenis';

type Props = {
  /** Far background image (moves the most). */
  layer1Src: string;
  /** Mid image layer. */
  layer2Src: string;
  /** Foreground image layer (moves the least). Should be a transparent cut-out. */
  layer4Src: string;
  /** Layer 3: the title, sitting between the mid and foreground layers. */
  title?: ReactNode;
  /** What follows the header. Defaults to the Osmo demo icon. */
  children?: ReactNode;
  /** Lenis smooth scrolling while this component is mounted. Off by default: trackpads already
   *  have momentum, and Lenis on top of it feels laggy ("rubber band"). */
  smoothScroll?: boolean;
  /** yPercent travel for layers 1–4 over the header's height. Osmo's originals: [70, 55, 40, 10]. */
  speeds?: [number, number, number, number];
  headerId?: string;
  className?: string;
};

export function ParallaxComponent({
  layer1Src, layer2Src, layer4Src,
  title = <h2 className="parallax__title">Parallax</h2>,
  children, smoothScroll = false, speeds = [70, 55, 40, 10], headerId, className = '',
}: Props) {
  const parallaxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!parallaxRef.current) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    gsap.registerPlugin(ScrollTrigger);

    // Scope every tween/trigger to this component so cleanup never touches other ScrollTriggers.
    const ctx = gsap.context(() => {
      const triggerElement = parallaxRef.current?.querySelector('[data-parallax-layers]');
      if (!triggerElement || reduce) return;

      const tl = gsap.timeline({
        scrollTrigger: { trigger: triggerElement, start: '0% 0%', end: '100% 0%', scrub: 0 },
      });

      const layers = speeds.map((yPercent, i) => ({ layer: String(i + 1), yPercent }));

      layers.forEach((layerObj, idx) => {
        tl.to(
          triggerElement.querySelectorAll(`[data-parallax-layer="${layerObj.layer}"]`),
          { yPercent: layerObj.yPercent, ease: 'none' },
          idx === 0 ? undefined : '<'
        );
      });
    }, parallaxRef);

    let lenis: Lenis | null = null;
    const raf = (time: number) => { lenis?.raf(time * 1000); };
    if (smoothScroll && !reduce) {
      // Gentler than Lenis' defaults, and never on touch (native momentum is better there).
      lenis = new Lenis({ lerp: 0.14, wheelMultiplier: 1, smoothWheel: true, syncTouch: false });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);
    }

    return () => {
      ctx.revert();                 // kills this component's timeline + ScrollTrigger only
      gsap.ticker.remove(raf);      // the original never removed this callback
      gsap.ticker.lagSmoothing(500, 33);
      lenis?.destroy();
    };
  }, [smoothScroll, speeds.join(',')]);

  return (
    <div className={`parallax ${className}`} ref={parallaxRef}>
      <section className="parallax__header" id={headerId}>
        <div className="parallax__visuals">
          <div className="parallax__black-line-overflow"></div>
          <div data-parallax-layers className="parallax__layers">
            <img src={layer1Src} loading="eager" width="800" data-parallax-layer="1" alt="" className="parallax__layer-img" />
            <img src={layer2Src} loading="eager" width="800" data-parallax-layer="2" alt="" className="parallax__layer-img" />
            <div data-parallax-layer="3" className="parallax__layer-title">{title}</div>
            <img src={layer4Src} loading="eager" width="800" data-parallax-layer="4" alt="" className="parallax__layer-img" />
          </div>
          <div className="parallax__fade"></div>
        </div>
      </section>
      <section className="parallax__content">
        {children ?? (
          <svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="0 0 160 160" fill="none" className="osmo-icon-svg">
            <path d="M94.8284 53.8578C92.3086 56.3776 88 54.593 88 51.0294V0H72V59.9999C72 66.6273 66.6274 71.9999 60 71.9999H0V87.9999H51.0294C54.5931 87.9999 56.3777 92.3085 53.8579 94.8283L18.3431 130.343L29.6569 141.657L65.1717 106.142C67.684 103.63 71.9745 105.396 72 108.939V160L88.0001 160L88 99.9999C88 93.3725 93.3726 87.9999 100 87.9999H160V71.9999H108.939C105.407 71.9745 103.64 67.7091 106.12 65.1938L106.142 65.1716L141.657 29.6568L130.343 18.3432L94.8284 53.8578Z" fill="currentColor"></path>
          </svg>
        )}
      </section>
    </div>
  );
}
