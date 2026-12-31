import { Pause } from '../components/FloorStatus'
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
      {/* A row of links on wide screens, and a menu that opens without a script on phones. */}
      <button type="button" className="bar-menu" popoverTarget="sections">
        <Icon name="menu" />
        Menu
      </button>
      <nav
        id="sections"
        popover="auto"
        aria-label="Sections"
        onClick={(event) => event.currentTarget.hidePopover()}
      >
        {links.map((link) => (
          <a key={link.to} href={link.to}>
            <Icon name={link.icon} />
            {link.name}
          </a>
        ))}
        {/* The figure moves from the first screen on, so the way to stop it is here too. */}
        <Pause className="bar-pause" />
      </nav>
      <a className="button bar-mail" href={`mailto:${person.email}`}>
        <Icon name="mail" />
        Email me
      </a>
    </header>
  )
}
