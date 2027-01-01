import { createFileRoute } from '@tanstack/react-router'
import { person } from '../data/cv'
import { PDF } from '../sections/Hero'
import { Paper } from '../sections/Paper'

// The printed CV. scripts/finish-build.mjs turns this page into the PDF.
export const Route = createFileRoute('/cv')({
  head: () => ({
    meta: [{ title: `${person.name}, CV` }, { name: 'robots', content: 'noindex' }],
  }),
  component: () => (
    <main className="paper">
      <p className="paper-nav">
        <a href="/">Back to the site</a>
        <a href={PDF} download>
          Download the PDF
        </a>
      </p>
      <Paper />
    </main>
  ),
})
