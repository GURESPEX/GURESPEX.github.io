import archivo from '@fontsource-variable/archivo/files/archivo-latin-wght-normal.woff2?url'
import jersey from '@fontsource/jersey-25/files/jersey-25-latin-400-normal.woff2?url'
import departure from '@fontsource/departure-mono/files/departure-mono-latin-400-normal.woff2?url'
import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router'
import { person, site } from '../data/cv'
import css from '../styles/site.css?url'

const title = `${person.name}, ${person.role}`
const description = `The web CV of ${person.name}, ${person.job} in Thailand. Experience, projects, skills and contact.`

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title },
      { name: 'description', content: description },
      { name: 'theme-color', content: '#1f1522' },
      { property: 'og:type', content: 'profile' },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:url', content: `${site}/` },
      { property: 'og:image', content: `${site}/share.png` },
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
      {
        property: 'og:image:alt',
        content: `A low polygon figure of ${person.name} in his workshop, with the robots he directs`,
      },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
    links: [
      { rel: 'preload', href: jersey, as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' },
      { rel: 'preload', href: departure, as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' },
      { rel: 'preload', href: archivo, as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' },
      { rel: 'stylesheet', href: css },
      { rel: 'icon', href: '/icon.png', type: 'image/png' },
    ],
  }),
  component: () => (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <Outlet />
        <Scripts />
      </body>
    </html>
  ),
})
