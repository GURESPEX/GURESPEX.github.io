import { Icon } from '../components/Icon'
import type { IconName } from '../components/Icon'
import { person } from '../data/cv'

const links: Array<{ to: string; name: string; icon: IconName }> = [
  { to: '#method', name: 'How I work', icon: 'robot' },
  { to: '#experience', name: 'Experience', icon: 'briefcase' },
  { to: '#projects', name: 'Projects', icon: 'box' },
  { to: '#skills', name: 'Skills', icon: 'cpu' },
  { to: '#contact', name: 'Contact', icon: 'mail' },
]

export function Header() {
  const [first, last] = person.name.split(' ')
  return (
    <header className="bar" data-solid>
      <a className="bar-name" href="#top" aria-label={person.name} translate="no">
        {first} <span>{last}</span>
      </a>
      <nav aria-label="Sections">
        {links.map((link) => (
          <a key={link.to} href={link.to} aria-label={link.name}>
            <Icon name={link.icon} />
            <span>{link.name}</span>
          </a>
        ))}
      </nav>
    </header>
  )
}
