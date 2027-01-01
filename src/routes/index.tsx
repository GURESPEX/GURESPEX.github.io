import { createFileRoute } from '@tanstack/react-router'
import { Scene } from '../components/Scene'
import { person, site } from '../data/cv'
import { Contact } from '../sections/Contact'
import { Experience } from '../sections/Experience'
import { Hero } from '../sections/Hero'
import { Method } from '../sections/Method'
import { Paper } from '../sections/Paper'
import { Projects } from '../sections/Projects'
import { Route as Timeline } from '../sections/Route'
import { Education, Skills } from '../sections/Skills'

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
      <Timeline />
      <main id="main">
        <Hero />
        <Experience />
        <Method />
        <Projects />
        <Skills />
        <Education />
        <Contact />
      </main>
      <div className="paper on-paper">
        <Paper />
      </div>
    </>
  ),
})
