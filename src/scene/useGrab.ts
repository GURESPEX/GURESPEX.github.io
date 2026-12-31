import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";

/** True when the pointer is on page content that lies over the scene. */
export const overPage = (e: ThreeEvent<PointerEvent | MouseEvent>) =>
  (e.nativeEvent.target as Element).closest("a, button, summary, input, header, [data-solid]") !==
  null;

type Handlers = {
  start?: (e: ThreeEvent<PointerEvent>) => void;
  /** Pixels since the last call, and since the start. */
  move?: (dx: number, dy: number, totalX: number, totalY: number) => void;
  end?: (moved: number, cancelled: boolean) => void;
};

/** Press, drag and release on an object. A finger that scrolls the page cancels the grab. */
export function useGrab(handlers: Handlers, cursor = "grab") {
  const latest = useRef(handlers);
  latest.current = handlers;
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  return useMemo(() => {
    const root = document.documentElement;
    return {
      onPointerOver: (e: ThreeEvent<PointerEvent>) => {
        if (!overPage(e)) root.style.cursor = cursor;
      },
      onPointerOut: () => {
        if (!stop.current) root.style.cursor = "";
      },
      onPointerDown: (e: ThreeEvent<PointerEvent>) => {
        if (overPage(e) || e.button !== 0 || stop.current) return;
        e.stopPropagation();
        const id = e.pointerId;
        const from = { x: e.clientX, y: e.clientY };
        let last = from;
        root.classList.add("grabbing");
        if (cursor === "grab") root.style.cursor = "grabbing";
        latest.current.start?.(e);

        const move = (ev: PointerEvent) => {
          if (ev.pointerId !== id) return;
          latest.current.move?.(
            ev.clientX - last.x,
            ev.clientY - last.y,
            ev.clientX - from.x,
            ev.clientY - from.y,
          );
          last = { x: ev.clientX, y: ev.clientY };
        };
        const end = (ev: PointerEvent) => {
          if (ev.pointerId !== id) return;
          stop.current?.();
          const moved = Math.hypot(last.x - from.x, last.y - from.y);
          latest.current.end?.(moved, ev.type === "pointercancel");
        };
        stop.current = () => {
          stop.current = null;
          root.classList.remove("grabbing");
          root.style.cursor = "";
          removeEventListener("pointermove", move);
          removeEventListener("pointerup", end);
          removeEventListener("pointercancel", end);
        };
        addEventListener("pointermove", move);
        addEventListener("pointerup", end);
        addEventListener("pointercancel", end);
      },
    };
  }, [cursor]);
}
