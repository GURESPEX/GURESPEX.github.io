import { person } from "../content";

export function NotFound() {
  return (
    <main className="lost">
      <svg viewBox="0 0 320 120" aria-hidden="true">
        <path d="M0 40h150M0 80h150M200 40h120M200 80h120" stroke="currentColor" strokeWidth="2" />
        <path d="M150 34v52M200 34v52" stroke="currentColor" strokeWidth="8" />
        <g transform="rotate(24 178 96)">
          <rect x="150" y="84" width="56" height="24" rx="8" fill="#1a3be0" />
          <rect x="166" y="86" width="24" height="20" fill="#f6f7f7" />
        </g>
      </svg>
      <h1>This tube ends here</h1>
      <p>There is no page at this address. The portfolio of {person.name} is one page away.</p>
      <p className="actions">
        <a className="button" href="/">
          Go to the portfolio
        </a>
      </p>
    </main>
  );
}
