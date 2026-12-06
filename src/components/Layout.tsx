import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';

export const TOOLS = [
  { path: '/first-follow', name: 'First & Follow' },
  { path: '/left-recursion', name: 'Left recursion' },
  { path: '/left-factoring', name: 'Left factoring' },
  { path: '/ll1', name: 'LL(1) parser' },
  { path: '/tokenizer', name: 'Tokenizer' },
  { path: '/compiler', name: 'Mini compiler' },
  { path: '/ascii', name: 'ASCII' },
];

function Logo() {
  return (
    <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="6" fill="currentColor" />
      <path d="M5 16h13" stroke="var(--paper)" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M14 10.5 19.5 16 14 21.5" fill="none" stroke="var(--paper)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="25" cy="16" r="3" fill="var(--accent)" />
    </svg>
  );
}

const isDark = () =>
  document.documentElement.dataset.theme === 'dark' ||
  (!document.documentElement.dataset.theme && window.matchMedia('(prefers-color-scheme: dark)').matches);

function ThemeToggle() {
  const [dark, setDark] = useState(isDark);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => setDark(isDark());
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const flip = () => {
    const next = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('theme', next);
    } catch {
      /* storage can be blocked; the theme still applies for this visit */
    }
    setDark(!dark);
  };
  return (
    <button type="button" className="theme-btn" onClick={flip} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} title={dark ? 'Light theme' : 'Dark theme'}>
      {dark ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4.5" />
          <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" />
        </svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
        </svg>
      )}
    </button>
  );
}

function Nav({ className }: { className: string }) {
  return (
    <nav className={`nav ${className}`} aria-label="Tools">
      {TOOLS.map((t) => (
        <NavLink key={t.path} to={t.path}>
          {t.name}
        </NavLink>
      ))}
    </nav>
  );
}

export default function Layout() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector('.nav-mobile a[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [pathname]);
  return (
    <>
      <header className="top">
        <div className="wrap">
          <div className="top-inner">
            <Link to="/" className="brand">
              <Logo />
              All In One Compiler
            </Link>
            <Nav className="nav-desktop" />
            <ThemeToggle />
          </div>
          <Nav className="nav-mobile" />
        </div>
      </header>
      <main>
        <div className="wrap">
          <Outlet />
        </div>
      </main>
      <footer className="foot">
        <div className="wrap">
          <p>Started as my bachelor's project. Everything runs in your browser.</p>
          <nav aria-label="Links">
            <a href="https://github.com/Shyam-Makwana/all-in-one-compiler">GitHub</a>
            <a href="https://shyammakwana.com">Portfolio</a>
          </nav>
        </div>
      </footer>
    </>
  );
}
