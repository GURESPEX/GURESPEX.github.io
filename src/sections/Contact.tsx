import { useState } from 'react'
import { Icon } from '../components/Icon'
import { person } from '../data/cv'
import { PDF } from './Hero'

export function Contact() {
  const [copied, setCopied] = useState<'no' | 'yes' | 'failed'>('no')

  async function copy() {
    try {
      await navigator.clipboard.writeText(person.email)
      setCopied('yes')
    } catch {
      setCopied('failed')
    }
  }

  return (
    <section id="contact" data-stop="contact" className="stop stop-right contact">
      <div className="hold">
        <div className="plate" data-solid>
          <h2>Contact</h2>
          <p className="intro">Email is the quickest way to reach me.</p>
          <a className="address" href={`mailto:${person.email}`}>
            {person.email.split('@')[0]}
            <wbr />@{person.email.split('@')[1]}
          </a>
          <div className="actions">
            <a className="button button-main" href={`mailto:${person.email}`}>
              <Icon name="mail" />
              Email me
            </a>
            <button type="button" className="button button-copy" onClick={copy}>
              <Icon name={copied === 'yes' ? 'check' : 'copy'} />
              {copied === 'yes' ? 'Copied' : 'Copy address'}
            </button>
          </div>
          <p role="status" className="note">
            {copied === 'yes' && 'The address is on your clipboard.'}
            {copied === 'failed' &&
              'Your browser blocked the copy. Select the address above and copy it by hand.'}
          </p>
          <ul className="links">
            <li>
              <a href={person.linkedin}>
                <Icon name="linkedin" />
                LinkedIn
              </a>
            </li>
            <li>
              <a href={person.github}>
                <Icon name="github" />
                GitHub
              </a>
            </li>
            <li>
              <a href={PDF} download>
                <Icon name="download" />
                CV as PDF
              </a>
            </li>
          </ul>
        </div>
      </div>
    </section>
  )
}
