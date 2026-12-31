import { Component, Suspense, lazy, useCallback, useEffect, useState, type ReactNode } from "react";

const Stage = lazy(async () => {
  // The textures are drawn with the page font, so it has to be there first.
  const [stage] = await Promise.all([
    import("./Stage"),
    document.fonts.load('600 40px "Archivo Variable"').catch(() => []),
  ]);
  return stage;
});

function hasWebGL(): boolean {
  try {
    return document.createElement("canvas").getContext("webgl2") !== null;
  } catch {
    return false;
  }
}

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
  useEffect(() => {
    if (!hasWebGL()) return setState("off");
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
            <Stage onLost={lost} />
          </Suspense>
        </Guard>
      )}
    </div>
  );
}
