import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { approve, newDesk, sendBack, type Desk, type Sheet } from "./desk";
import { stops } from "../content";
import { placeAt, spanOf, type Span } from "./journey";

/** What just happened on the desk. The scene plays it, the page says it. */
export type DeskEvent = {
  n: number;
  /** "caught" is a stamp on a sheet that is wrong although its tests pass. */
  kind: "approved" | "caught" | "returned" | "refused" | "reset";
  sheet?: Sheet;
};

type State = {
  /** The nearest stop, for the navigation and the room light. */
  stop: number;
  /** The room goes dark at the approval desk. The scene decides when it is drawn. */
  dark: boolean;
  desk: Desk;
  event: DeskEvent;
  project: number;
  card: number;
  /** True once the first 3D frame is on screen. */
  sceneReady: boolean;
  /** This browser gets no scene, only the words. */
  plain: boolean;
  /** The sheet the scene is still busy with. The ticket waits for it. */
  acting: Sheet | null;
  /** Asked for the next sheet while the last one was still on its way. The scene speeds up. */
  hurry: boolean;
  /** The visitor let go of the stamp too early. */
  tooSoon: boolean;
  set: (
    part: Partial<
      Pick<
        State,
        | "stop"
        | "dark"
        | "project"
        | "card"
        | "sceneReady"
        | "plain"
        | "acting"
        | "hurry"
        | "tooSoon"
      >
    >,
  ) => void;
  approve: () => void;
  sendBack: () => void;
  resetDesk: () => void;
};

export const useStore = create<State>()((set, get) => {
  const act = (kind: "approved" | "returned", step: (desk: Desk) => Desk) => {
    const { desk, event, acting } = get();
    const sheet = desk.queue[0];
    if (acting) return set({ hurry: true });
    if (!sheet) return;
    const next = step(desk);
    const done = next === desk ? "refused" : next.queue[0]?.caught ? "caught" : kind;
    set({ tooSoon: false, desk: next, event: { n: event.n + 1, kind: done, sheet } });
  };
  return {
    stop: 0,
    dark: false,
    desk: newDesk(),
    event: { n: 0, kind: "reset" },
    project: 0,
    card: 0,
    sceneReady: false,
    plain: false,
    acting: null,
    hurry: false,
    tooSoon: false,
    set,
    approve: () => act("approved", approve),
    sendBack: () => act("returned", sendBack),
    resetDesk: () => set({ desk: newDesk(), event: { n: get().event.n + 1, kind: "reset" } }),
  };
});

/** The scroll position as a place on the tube. Read every frame, so it lives outside React. */
export const journey = { place: 0 };

const lessMotion = () => matchMedia("(prefers-reduced-motion: reduce)");
const onLessMotion = (changed: () => void) => {
  const query = lessMotion();
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
};
/** Follows the setting of the system, also while the page is open. */
export const useLessMotion = () => useSyncExternalStore(onLessMotion, () => lessMotion().matches);

const DESK = stops.indexOf("desk");

/** Shows the room as dark as its lamps are: 0 to 1. Without a number the page decides by itself. */
export function shadeRoom(level?: number) {
  const { style, dataset } = document.documentElement;
  if (level === undefined) style.removeProperty("--dark");
  else {
    style.setProperty("--dark", level.toFixed(3));
    dataset.room = level > 0.5 ? "dark" : "light";
  }
}

/** `ahead` is how far the page is in front of the camera. A jump past the desk leaves the light on. */
export function lightRoom(place: number, ahead = 0) {
  const dark = Math.abs(place - DESK) < 0.5 && Math.abs(ahead) < 0.8;
  if (dark !== useStore.getState().dark) useStore.getState().set({ dark });
}

/** Follows the page and keeps `journey.place` true. Returns the clean-up. */
export function followScroll(): () => void {
  let spans: Span[] = [];
  let pause = 0;
  let width = innerWidth;
  const read = () => {
    // After a turn the old measures are wrong, whichever event comes first.
    if (width !== innerWidth) return measure();
    journey.place = placeAt(spans, scrollY + innerHeight / 2);
    const stop = Math.round(journey.place);
    if (stop !== useStore.getState().stop) useStore.getState().set({ stop });
    if (useStore.getState().sceneReady) return;
    // Without the lamps the room waits for a pause, so a jump past the desk does not flash.
    clearTimeout(pause);
    pause = window.setTimeout(() => lightRoom(journey.place), 80);
  };
  // Turning a phone changes every height. The reader stays with the section on screen.
  const measure = () => {
    const { stop } = useStore.getState();
    const turned = width !== innerWidth;
    width = innerWidth;
    spans = stops.map((id) => {
      const box = document.querySelector(`[data-stop="${id}"]`)!.getBoundingClientRect();
      return spanOf(box.top + scrollY, box.bottom + scrollY, innerHeight);
    });
    if (turned && Math.round(placeAt(spans, scrollY + innerHeight / 2)) !== stop) {
      const section = document.querySelector(`[data-stop="${stops[stop]}"]`)!;
      scrollBy({ top: section.getBoundingClientRect().top, behavior: "instant" });
    }
    read();
  };
  const sizes = new ResizeObserver(measure);
  sizes.observe(document.body);
  addEventListener("scroll", read, { passive: true });
  addEventListener("resize", measure);
  measure();
  return () => {
    sizes.disconnect();
    clearTimeout(pause);
    removeEventListener("scroll", read);
    removeEventListener("resize", measure);
  };
}
