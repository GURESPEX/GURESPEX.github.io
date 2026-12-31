import { Component, Suspense, lazy, useCallback, useEffect, useState, type ReactNode } from "react";
import { useStore } from "../lib/store";

const Stage = lazy(async () => {
  // The textures are drawn with the page font, so it has to be there first.
  const [stage] = await Promise.all([
    import("./Stage"),
    document.fonts.load('600 40px "Archivo Variable"').catch(() => []),
  ]);
  return stage;
});

/**
 * Without a graphics card the processor draws every pixel, a few frames a second, and the page
 * stalls. Such a machine gets the words alone. `?light` asks for the plain scene anyway.
 */
function canDraw(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return false;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const card = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return wantsLight() || !/swiftshader|llvmpipe|software|basic render/i.test(card);
  } catch {
    return false;
  }
}

const wantsLight = () => new URLSearchParams(location.search).has("light");

/** The page works without the scene, so a crash in 3D only takes the scene away. */
class Guard extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  override render() {
    return this.state.broken ? null : this.props.children;
  }
}

/** Loads the 3D code once the text is on screen. */
export function StageLoader() {
  const [state, setState] = useState<"wait" | "on" | "off">("wait");
  useEffect(() => useStore.getState().set({ plain: state === "off" }), [state]);
  useEffect(() => {
    if (!canDraw()) return setState("off");
    const start = () => setState("on");
    const id = "requestIdleCallback" in window ? requestIdleCallback(start, { timeout: 800 }) : 0;
    if (!id) start();
    return () => {
      if (id) cancelIdleCallback(id);
    };
  }, []);
  const lost = useCallback(() => setState("off"), []);
  return (
    <div className="stage" aria-hidden="true">
      {state === "on" && (
        <Guard>
          <Suspense>
            <Stage light={wantsLight()} onLost={lost} />
          </Suspense>
        </Guard>
      )}
    </div>
  );
}
