import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { remembered, useAuth } from '../../lib/auth';
import Brand from '../ui/Brand';

export default function GlassNav() {
  const auth = useAuth();
  const isSignedIn = auth.isSignedIn || (!auth.isLoaded && remembered());
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <nav aria-label="Main" className={`fixed left-1/2 top-3 z-50 flex w-[min(94%,900px)] -translate-x-1/2 items-center justify-between rounded-2xl border px-3 py-2 backdrop-blur-xl transition-all duration-300 sm:top-4 sm:px-4 ${scrolled ? 'border-amber/30 bg-panel/80 shadow-2xl shadow-black/40' : 'border-white/10 bg-panel/50 shadow-xl'}`}>
      <a href="#top" className="flex items-center gap-2.5">
        <Brand size="h-7 w-7" />
        <span className="text-sm font-semibold tracking-wide">MARSHAL</span>
      </a>
      <div className="hidden items-center gap-6 text-sm text-mist sm:flex">
        <a href="#how" className="transition-colors hover:text-chalk">How it works</a>
        <a href="#discover" className="transition-colors hover:text-chalk">What it handles</a>
      </div>
      <Link to={isSignedIn ? '/app' : '/sign-in'} className="btn-glow rounded-lg bg-chalk px-4 py-2 text-sm font-semibold text-ink transition active:scale-95">
        {isSignedIn ? 'Open app' : 'Sign in'}
      </Link>
    </nav>
  );
}
