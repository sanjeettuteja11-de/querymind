"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

// Emil Kowalski: ease-out for entering elements, 150-300ms for UI
const EASE = "power3.out"; // ≈ cubic-bezier(0.23, 1, 0.32, 1)
const DUR = 0.22;          // 220ms
const STAGGER = 0.04;      // 40ms between items

export function ScrollAnimations() {
  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      // Keep state/feedback transitions, remove spatial movement
      gsap.set(".gsap-reveal, .gsap-reveal-stagger > *, .gsap-heading", {
        opacity: 1,
        y: 0,
        clearProps: "transform",
      });
      return;
    }

    // Set initial state before batch registers
    gsap.set(".gsap-reveal", { opacity: 0, y: 14 });
    gsap.set(".gsap-heading", { opacity: 0, y: 14 });

    // Batch reveal for .gsap-reveal
    ScrollTrigger.batch(".gsap-reveal", {
      interval: 0.06,
      batchMax: 8,
      onEnter: (batch) => {
        gsap.to(batch, {
          opacity: 1,
          y: 0,
          duration: DUR,
          ease: EASE,
          stagger: STAGGER,
        });
      },
      start: "top 90%",
      once: true,
    });

    // Staggered children inside .gsap-reveal-stagger
    document.querySelectorAll(".gsap-reveal-stagger").forEach((container) => {
      const children = Array.from(container.children) as HTMLElement[];
      gsap.set(children, { opacity: 0, y: 14 });

      ScrollTrigger.create({
        trigger: container,
        start: "top 88%",
        once: true,
        onEnter: () => {
          gsap.to(children, {
            opacity: 1,
            y: 0,
            duration: DUR,
            ease: EASE,
            stagger: STAGGER,
          });
        },
      });
    });

    // Section headings — same timing, no extra drama (Emil: fast is confident)
    ScrollTrigger.batch(".gsap-heading", {
      onEnter: (batch) => {
        gsap.to(batch, {
          opacity: 1,
          y: 0,
          duration: DUR,
          ease: EASE,
          stagger: STAGGER,
        });
      },
      start: "top 88%",
      once: true,
    });

    requestAnimationFrame(() => ScrollTrigger.refresh());

    return () => {
      ScrollTrigger.getAll().forEach((t) => t.kill());
    };
  }, []);

  return null;
}
