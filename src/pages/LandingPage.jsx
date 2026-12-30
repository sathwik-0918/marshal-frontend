import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { ArrowRight, Eye, FileDown, MessageSquareText, ShieldCheck, Undo2, WandSparkles } from 'lucide-react';
import GlassNav from '../components/marketing/GlassNav';
import ScheduleReflowDemo from '../components/marketing/ScheduleReflowDemo';
import Brand from '../components/ui/Brand';
import Reveal from '../components/ui/Reveal';
import { spot } from '../utils/spot';

const CATEGORIES = [
  { name: 'Cultural fests', span: 'md:col-span-2 md:row-span-2', color: 'var(--color-cat-fest)', copy: "Ten days, a dozen venues, hundreds of moving parts. When the auditorium goes dark at 4pm, MARSHAL doesn't wait for someone to notice." },
  { name: 'Tournaments', span: '', color: 'var(--color-cat-tournament)', copy: '"Running 20 late" becomes a new slot that collides with nothing, proposed in seconds.' },
  { name: '40-day campaigns', span: '', color: 'var(--color-cat-campaign)', copy: 'Long dependencies, many owners. One missed deadline, fully traced back to why.' },
  { name: 'Your own week', span: 'md:col-span-2', color: 'var(--color-cat-personal)', copy: 'One person, no approvals needed. The same engine, scaled all the way down.' },
];
const STEPS = [
  { icon: MessageSquareText, title: 'Say it your way', text: 'Type the subjects, teachers and timings, or upload the file you already have.' },
  { icon: Eye, title: 'Check the preview', text: 'See every section before anything is saved, and ask why a class sits where it does.' },
  { icon: WandSparkles, title: 'Change it in a sentence', text: '"A teacher is away on Friday." You see the new plan first, then approve it.' },
];
const FACTS = [
  { icon: ShieldCheck, text: 'No teacher or room clashes' },
  { icon: Undo2, text: 'Preview and undo changes' },
  { icon: FileDown, text: 'Excel and PDF downloads' },
];
const TICKER = [
  ['09:30', 'Data Structures', 'Room 304', 'On time', 'text-success'],
  ['11:10', 'DBMS Lab', 'Lab 2', 'Moved', 'text-warning'],
  ['13:40', 'Mathematics', 'Room 210', 'On time', 'text-success'],
  ['14:30', 'Seminar', 'Main Hall', 'Now', 'text-amber'],
  ['15:20', 'Operating Systems', 'Room 118', 'Swapped', 'text-info'],
];
const STACK = ['React', 'Express', 'MongoDB', 'FastAPI', 'LangGraph', 'OR-Tools CP-SAT', 'Groq', 'OpenID Connect'];

export default function LandingPage() {
  const { isSignedIn } = useAuth();
  const start = isSignedIn ? '/app' : '/sign-up';

  return (
    <div id="top" className="min-h-dvh overflow-x-clip bg-ink text-chalk">
      <GlassNav />

      <section className="relative px-4 pb-14 pt-28 sm:px-6 sm:pt-40">
        <div className="grid-bg pointer-events-none absolute inset-0 opacity-60" />
        <div className="aurora -top-24 left-[8%] h-72 w-72 bg-cat-fest/25 sm:h-96 sm:w-96" />
        <div className="aurora right-[6%] top-16 h-64 w-64 bg-amber/20 sm:h-96 sm:w-96" />
        <div className="aurora left-1/3 top-72 h-64 w-64 bg-cat-campaign/20" />

        <div className="relative mx-auto flex max-w-5xl flex-col items-center text-center">
          <p className="rise flex items-center gap-2 rounded-full border border-amber/40 bg-amber/10 px-3 py-1 text-xs text-amber">
            <span className="h-2 w-2 animate-pulse rounded-full bg-amber" /> Built for real college timetables
          </p>
          <h1 className="rise mt-5 max-w-4xl text-[2rem] font-semibold leading-[1.12] tracking-tight sm:text-5xl lg:text-6xl" style={{ '--i': 1 }}>
            Plans survive the first five minutes.
            <span className="text-shine block">MARSHAL handles what happens after.</span>
          </h1>
          <p className="rise mt-4 max-w-xl text-sm text-mist sm:text-lg" style={{ '--i': 2 }}>
            Describe your week in plain words. Get a timetable without clashes, and change it in one sentence when life happens.
          </p>

          <div className="rise mt-7 flex w-full max-w-xs flex-col gap-3 sm:w-auto sm:max-w-none sm:flex-row" style={{ '--i': 3 }}>
            <Link to={start} className="btn-glow group flex min-h-12 items-center justify-center gap-2 rounded-xl bg-amber px-7 text-sm font-semibold text-ink transition hover:-translate-y-0.5 active:scale-95">
              {isSignedIn ? 'Open my schedules' : 'Start a schedule'} <ArrowRight size={16} className="transition group-hover:translate-x-1" />
            </Link>
            <a href="#how" className="flex min-h-12 items-center justify-center rounded-xl border border-border bg-panel/60 px-7 text-sm font-medium backdrop-blur transition hover:border-amber/60 active:scale-95">
              See how it works
            </a>
          </div>

          <ul className="rise mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-mist" style={{ '--i': 4 }}>
            {FACTS.map(({ icon: Icon, text }) => <li key={text} className="flex items-center gap-1.5"><Icon size={14} className="text-success" />{text}</li>)}
          </ul>

          <div className="rise mt-12 flex w-full justify-center" style={{ '--i': 5 }}>
            <div className="float flex w-full justify-center"><ScheduleReflowDemo /></div>
          </div>
        </div>
      </section>

      <div aria-hidden="true" className="overflow-hidden border-y border-border bg-panel/60 py-3 font-mono text-xs">
        <div className="marquee">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex shrink-0 gap-8 pr-8">
              {[...TICKER, ...TICKER].map(([time, name, room, state, tone], i) => (
                <span key={i} className="flex shrink-0 items-center gap-3"><b className="text-chalk">{time}</b><span className="text-mist">{name} · {room}</span><span className={tone}>{state}</span></span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <section id="how" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-16 sm:px-6 sm:py-24">
        <Reveal><h2 className="text-center text-xl font-semibold tracking-tight sm:text-3xl">Three steps, no spreadsheets</h2></Reveal>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <Reveal key={title} delay={i * 120}>
              <div onPointerMove={spot} className="spotlight h-full rounded-2xl border border-border bg-panel p-6 transition hover:-translate-y-1 hover:border-amber/50">
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber/15 text-amber"><Icon size={20} /></span>
                  <span className="font-mono text-3xl text-border">0{i + 1}</span>
                </div>
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm text-mist">{text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section id="discover" className="mx-auto max-w-6xl scroll-mt-24 px-4 pb-16 sm:px-6 sm:pb-24">
        <Reveal><h2 className="mb-6 text-sm font-medium text-mist">One engine, four kinds of chaos</h2></Reveal>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {CATEGORIES.map((cat, i) => (
            <Reveal key={cat.name} delay={i * 80} className={cat.span}>
              <div onPointerMove={spot} className="spotlight flex h-full min-h-[160px] flex-col justify-end rounded-2xl border border-white/10 p-6 transition hover:-translate-y-1 hover:border-white/25"
                style={{ background: `linear-gradient(160deg, color-mix(in srgb, ${cat.color} 18%, transparent) 0%, transparent 60%)` }}>
                <div className="mb-3 h-2 w-2 rounded-full" style={{ backgroundColor: cat.color, boxShadow: `0 0 12px ${cat.color}` }} />
                <h3 className="text-lg font-semibold">{cat.name}</h3>
                <p className="mt-1.5 text-sm text-mist">{cat.copy}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <Reveal>
          <div className="relative overflow-hidden rounded-3xl border border-amber/30 bg-panel p-8 text-center sm:p-12">
            <div className="aurora -bottom-32 left-1/2 h-64 w-64 bg-amber/25" />
            <div className="relative">
              <h2 className="text-xl font-semibold tracking-tight sm:text-3xl">Your next timetable can take minutes.</h2>
              <Link to={start} className="btn-glow mt-6 inline-flex min-h-12 items-center gap-2 rounded-xl bg-amber px-7 text-sm font-semibold text-ink transition hover:-translate-y-0.5 active:scale-95">
                Try it now <ArrowRight size={16} />
              </Link>
              <p className="mt-8 text-xs text-mist">Under the hood</p>
              <ul className="mt-3 flex flex-wrap justify-center gap-2">
                {STACK.map((name) => <li key={name} className="rounded-full border border-border bg-panel-raised px-3 py-1 font-mono text-[11px] text-mist">{name}</li>)}
              </ul>
            </div>
          </div>
        </Reveal>
      </section>

      <footer className="flex flex-col items-center gap-2 border-t border-border px-4 py-8 text-xs text-mist">
        <Brand size="h-6 w-6" />
        <p>MARSHAL · designed and built by Sathwik</p>
      </footer>
    </div>
  );
}
