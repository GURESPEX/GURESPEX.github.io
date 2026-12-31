import { Component, Suspense, lazy, useCallback, useEffect, useState, type ReactNode } from "react";
import { stops } from "../content";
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
class Guard extends Component<{ onBroken: () => void; children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  override componentDidCatch() {
    this.props.onBroken();
  }
  override render() {
    return this.state.broken ? null : this.props.children;
  }
}

/** Takes the scene away. What the visitor is reading stays on screen. */
function goPlain() {
  const { stop, set } = useStore.getState();
  const words = document.querySelector(`[data-stop="${stops[stop]}"] .text`)!;
  const top = Math.min(words.getBoundingClientRect().top, 88);
  set({ plain: true });
  requestAnimationFrame(() =>
    scrollBy({ top: words.getBoundingClientRect().top - top, behavior: "instant" }),
  );
}

const TRIES = 3;
/** Seconds a visible page waits for the first picture. */
const PATIENCE = 15;

/** Loads the 3D code once the text is on screen. */
export function StageLoader() {
  const plain = useStore((s) => s.plain);
  const ready = useStore((s) => s.sceneReady);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!canDraw()) return goPlain();
    const start = () => setTurn(1);
    const id = "requestIdleCallback" in window ? requestIdleCallback(start, { timeout: 800 }) : 0;
    if (!id) start();
    return () => {
      if (id) cancelIdleCallback(id);
    };
  }, []);

  useEffect(() => {
    if (!turn || ready || plain || wantsLight()) return;
    let seconds = 0;
    const id = setInterval(() => {
      if (!document.hidden && ++seconds === PATIENCE) goPlain();
    }, 1000);
    return () => clearInterval(id);
  }, [turn, ready, plain]);

  // Phones take the graphics memory from a page in the background, so draw again on return.
  const lost = useCallback(() => {
    if (turn === TRIES) return goPlain();
    const again = () => {
      if (document.hidden) return;
      document.removeEventListener("visibilitychange", again);
      setTurn(turn + 1);
    };
    document.addEventListener("visibilitychange", again);
    again();
  }, [turn]);

  return (
    <div className="stage" aria-hidden="true">
      {turn > 0 && !plain && (
        <Guard key={turn} onBroken={goPlain}>
          <Suspense>
            <Stage light={wantsLight()} onLost={lost} />
          </Suspense>
        </Guard>
      )}
    </div>
  );
}
