import { createFileRoute } from "@tanstack/react-router";
import { NotFound } from "../sections/NotFound";

/** Written out as 404.html, which GitHub Pages serves for every unknown address. */
export const Route = createFileRoute("/404")({
  head: () => ({ meta: [{ title: "Page not found" }, { name: "robots", content: "noindex" }] }),
  component: NotFound,
});
