import { createFileRoute } from '@tanstack/react-router'
import { Scene } from '../components/Scene'
import { person, site } from '../data/cv'
import { Contact } from '../sections/Contact'
import { Experience } from '../sections/Experience'
import { Header } from '../sections/Header'
import { Hero } from '../sections/Hero'
import { Method } from '../sections/Method'
import { Projects } from '../sections/Projects'
import { Skills } from '../sections/Skills'

const card = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: person.name,
  jobTitle: person.role,
  url: `${site}/`,
  email: `mailto:${person.email}`,
  sameAs: [person.linkedin, person.github],
}

export const Route = createFileRoute('/')({
  head: () => ({
    links: [{ rel: 'canonical', href: `${site}/` }],
    scripts: [{ type: 'application/ld+json', children: JSON.stringify(card) }],
  }),
  component: () => (
    <>
      <a className="skip" href="#main">
        Skip to the CV
      </a>
      <Scene />
      <Header />
      <main id="main">
        <Hero />
        <Method />
        <Experience />
        <Projects />
        <Skills />
        <Contact />
      </main>
    </>
  ),
})
