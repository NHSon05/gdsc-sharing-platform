"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";

export function PageEntrance({
  as: Container = "div",
  children,
  className,
}: {
  as?: "div" | "main";
  children: ReactNode;
  className?: string;
}) {
  const pathname = usePathname();
  const ref = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const page = ref.current;
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    if (!page || !motion.matches || typeof page.animate !== "function") return;

    let animation: Animation | undefined;
    const reveal = () => {
      if (motion.matches) {
        animation = page.animate([{ opacity: 0.4 }, { opacity: 1 }], {
          duration: 260,
          easing: "ease-out",
        });
      }
    };

    if (!page.querySelector("[data-page-loading]")) {
      reveal();
      return () => animation?.cancel();
    }

    // A streamed route can commit its pathname before its content is ready.
    const observer = new MutationObserver(() => {
      if (page.querySelector("[data-page-loading]")) return;
      observer.disconnect();
      reveal();
    });
    observer.observe(page, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      animation?.cancel();
    };
  }, [pathname]);

  return (
    <Container
      className={className}
      ref={(node) => {
        ref.current = node;
      }}
    >
      {children}
    </Container>
  );
}
