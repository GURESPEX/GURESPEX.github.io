import { createFileRoute } from "@tanstack/react-router";
import { person } from "../content";
import { Page } from "../sections/Page";

const card = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: person.name,
  alternateName: person.thaiName,
  jobTitle: person.role,
  url: "https://gurespex.github.io/",
  sameAs: [person.linkedin, person.github],
};

export const Route = createFileRoute("/")({
  head: () => ({
    links: [{ rel: "canonical", href: "https://gurespex.github.io/" }],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(card) }],
  }),
  component: Page,
});
