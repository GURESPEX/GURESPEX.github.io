import { createFileRoute } from '@tanstack/react-router'
import { NotFound } from '../sections/NotFound'

export const Route = createFileRoute('/404')({
  head: () => ({
    meta: [{ title: 'Page not found' }, { name: 'robots', content: 'noindex' }],
  }),
  component: NotFound,
})
