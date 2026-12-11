"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * A sideways-scrolling row with a thin scroll indicator under it, because
 * iPhone hides scrollbars. The thumb's width is the visible share of the row
 * and it moves as the row scrolls; it is styled in home.css. Hidden when
 * everything fits.
 */
export function ScrollRow({ children }: { children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const list = row.current?.firstElementChild as HTMLElement | null;
    if (!list || !track.current || !thumb.current) return;
    const trackEl = track.current;
    const thumbEl = thumb.current;

    const update = () => {
      const share = list.clientWidth / list.scrollWidth;
      trackEl.hidden = share >= 0.999;
      const trackWidth = trackEl.clientWidth;
      const thumbWidth = Math.max(share * trackWidth, 24);
      const room = list.scrollWidth - list.clientWidth;
      const progress = room > 0 ? list.scrollLeft / room : 0;
      thumbEl.style.width = `${thumbWidth}px`;
      thumbEl.style.transform = `translateX(${progress * (trackWidth - thumbWidth)}px)`;
    };

    update();
    list.addEventListener("scroll", update, { passive: true });
    const resize = new ResizeObserver(update);
    resize.observe(list);
    return () => {
      list.removeEventListener("scroll", update);
      resize.disconnect();
    };
  }, []);

  return (
    <div ref={row}>
      {children}
      <div className="scroll-track" ref={track} aria-hidden="true">
        <div className="scroll-thumb" ref={thumb} />
      </div>
    </div>
  );
}
