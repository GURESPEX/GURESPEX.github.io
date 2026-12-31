import { HeadContent, Outlet, Scripts, createRootRoute, useLocation } from "@tanstack/react-router";
import archivo from "@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2?url";
import { person } from "../content";
import styles from "../styles.css?url";

const site = "https://gurespex.github.io";
const title = `${person.name}, ${person.role}`;
const description =
  "Full stack developer in Thailand who works AI-native. React, TypeScript and .NET, from the interface to the API. See the work and get in touch.";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title },
      { name: "description", content: description },
      { name: "theme-color", content: "#dbe2e8" },
      { property: "og:type", content: "profile" },
      { property: "og:url", content: `${site}/` },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:image", content: `${site}/share.png` },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      {
        property: "og:image:alt",
        content: "A cobalt capsule above the mouth of a glass pneumatic tube",
      },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: styles },
      { rel: "preload", as: "font", type: "font/woff2", href: archivo, crossOrigin: "anonymous" },
      { rel: "icon", type: "image/svg+xml", href: "/icon.svg" },
    ],
  }),
  component: Root,
});

function Root() {
  // GitHub Pages serves the 404 page at any address, and the router would not know that address.
  // The page is only words and a link, so it goes without scripts.
  const scripts = useLocation().pathname !== "/404";
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <Outlet />
        {scripts && <Scripts />}
      </body>
    </html>
  );
}
