import archivo from '@fontsource-variable/archivo/files/archivo-latin-wght-normal.woff2?url'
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
      { name: 'theme-color', content: '#c5c5ce' },
      { property: 'og:type', content: 'profile' },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:url', content: `${site}/` },
      { property: 'og:image', content: `${site}/share.png` },
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
      {
        property: 'og:image:alt',
        content: `A low polygon figure of ${person.name} in black sunglasses, behind a counter marked Review`,
      },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
    links: [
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
