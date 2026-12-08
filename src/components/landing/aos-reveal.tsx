"use client";

import { useEffect, useRef, useState } from "react";

type AosEffect = "fade-up" | "fade-down" | "fade-left" | "fade-right" | "zoom-in";

export function AosReveal({
  children,
  effect = "fade-up",
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  effect?: AosEffect;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(
    () => typeof window !== "undefined" && typeof IntersectionObserver === "undefined"
  );

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -32px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-aos={effect}
      className={`aos-item ${visible ? "aos-visible" : ""} ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}
