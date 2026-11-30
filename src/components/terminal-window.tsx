import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { MatrixRain } from './matrix-rain';

// 眼睛 (霍德爾之目) - 雙鷹勾眼
const ASCII_ART = [
  '      /\\     /\\',
  '     /  \\   /  \\',
  '    |  > | |  > |',
  '     \\  /   \\  /',
  '      \\/     \\/',
];

const PROMPT = 'cat ~/welcome.txt';
const PROMPT2 = 'fastfetch';
const CHAR_DELAY = 50;
const LINE_DELAY = 400;
const ASCII_LINE_DELAY = 80;
const CURSOR_BLINK = 530;

/** Intro steps in play order; each one fully shows before the next starts. */
const PHASES = ['prompt', 'typing-line1', 'typing-line2', 'prompt2', 'typing-ascii', 'done'] as const;
type Phase = (typeof PHASES)[number];

const CURSOR_CLASS = 'inline-block h-4 w-0.5 motion-safe:animate-pulse bg-emerald-600 dark:bg-emerald-400';
const INLINE_CURSOR_CLASS = 'ml-0.5 inline-block h-4 w-0.5 motion-safe:animate-pulse bg-emerald-600 dark:bg-emerald-400';

interface TerminalWindowProps {
  title: string;
  tagline: string;
  ariaLabel: string;
  /** Render the finished terminal immediately (intro already played, or
   *  reduced motion) — no typing, no cursor blink, no Matrix layer. */
  skipIntro?: boolean;
  /** Called once when the typing intro has fully played. */
  onIntroComplete?: () => void;
  /** Start the terminal text only after the Matrix intro has finished. */
  startTyping?: boolean;
  /** Keep the Matrix layer mounted during its fade-out transition. */
  matrixVisible?: boolean;
  matrixOpacity?: number;
  className?: string;
}

const stepTexts = (title: string, tagline: string) => [PROMPT, title, tagline, PROMPT2];

function PromptLine({ className, children }: { className: string; children?: ReactNode }) {
  return (
    <div className={className}>
      <span className="text-emerald-600 dark:text-emerald-400">~</span>
      <span className="text-slate-500"> $ </span>
      {children}
    </div>
  );
}

export function TerminalWindow({
  title,
  tagline,
  ariaLabel,
  skipIntro = false,
  onIntroComplete,
  startTyping = true,
  matrixVisible = true,
  matrixOpacity = 1,
  className = '',
}: TerminalWindowProps) {
  const [typedPhase, setTypedPhase] = useState<Phase>('prompt');
  // Characters (or ASCII lines) of the current step shown so far.
  const [count, setCount] = useState(0);
  const [showCursor, setShowCursor] = useState(true);

  // skipIntro derives the finished frame directly (no state churn), so it
  // can switch on after mount without stepping through the phases.
  const phase: Phase = skipIntro ? 'done' : typedPhase;
  const step = PHASES.indexOf(phase);
  const typingActive = startTyping && !skipIntro;
  const texts = stepTexts(title, tagline);
  const shown = (index: number) =>
    index < step ? texts[index] : index === step ? texts[index].slice(0, count) : '';
  const asciiLines = phase === 'done' ? ASCII_ART : phase === 'typing-ascii' ? ASCII_ART.slice(0, count) : [];
  const cursor = (at: Phase, cursorClass = INLINE_CURSOR_CLASS) =>
    phase === at && showCursor && <span className={cursorClass} />;

  // One timer drives whichever step is active: type its characters (or
  // ASCII lines), then pause and advance to the next phase.
  useEffect(() => {
    if (!typingActive || typedPhase === 'done') return;
    const index = PHASES.indexOf(typedPhase);
    const isAscii = typedPhase === 'typing-ascii';
    // Text shows 0..length chars; ASCII adds lines 1..n. One tick each,
    // then the step advances after a pause.
    let next = isAscii ? 1 : 0;
    const last = isAscii ? ASCII_ART.length : stepTexts(title, tagline)[index].length;
    let advanceId: number | undefined;
    const tickId = window.setInterval(
      () => {
        if (next <= last) {
          setCount(next++);
          return;
        }
        window.clearInterval(tickId);
        advanceId = window.setTimeout(() => {
          setCount(0);
          setTypedPhase(PHASES[index + 1]);
        }, LINE_DELAY);
      },
      isAscii ? ASCII_LINE_DELAY : CHAR_DELAY
    );
    return () => {
      window.clearInterval(tickId);
      window.clearTimeout(advanceId);
    };
  }, [typedPhase, typingActive, title, tagline]);

  // Report a fully played intro (not a skipped one) exactly once.
  useEffect(() => {
    if (typingActive && typedPhase === 'done') onIntroComplete?.();
  }, [typedPhase, typingActive, onIntroComplete]);

  // Blinking cursor
  useEffect(() => {
    if (!typingActive || phase === 'done') return;
    const id = window.setInterval(() => setShowCursor((c) => !c), CURSOR_BLINK);
    return () => window.clearInterval(id);
  }, [phase, typingActive]);

  const line1 = shown(1);
  const line2 = shown(2);

  return (
    <div
      className={`relative flex h-[330px] flex-col overflow-hidden rounded-xl border border-slate-300 bg-slate-100 shadow-xl dark:border-slate-700/50 dark:bg-slate-900 sm:h-[365px] lg:h-[420px] ${className}`}
      role="img"
      aria-label={ariaLabel}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-20 transition-opacity duration-500 ease-out dark:opacity-30"
        aria-hidden="true"
      >
        {matrixVisible && !skipIntro && (
          <MatrixRain
            className="h-full w-full"
            opacity={matrixOpacity}
          />
        )}
      </div>
      {/* macOS-style title bar */}
      <div className="relative z-10 flex items-center gap-2 border-b border-slate-200 px-4 py-2.5 dark:border-slate-700/50 sm:px-5 sm:py-3 lg:px-6 lg:py-3.5">
        <div className="flex gap-1.5 sm:gap-2">
          <span className="h-3 w-3 rounded-full bg-red-500/90 sm:h-3.5 sm:w-3.5 lg:h-4 lg:w-4" />
          <span className="h-3 w-3 rounded-full bg-amber-500/90 sm:h-3.5 sm:w-3.5 lg:h-4 lg:w-4" />
          <span className="h-3 w-3 rounded-full bg-emerald-500/90 sm:h-3.5 sm:w-3.5 lg:h-4 lg:w-4" />
        </div>
        <span className="ml-4 font-mono text-xs text-slate-500 sm:text-sm dark:text-slate-400 lg:text-base">
          gbanyan@blog — zsh
        </span>
      </div>

      {/* Terminal content */}
      <div data-terminal-content className="relative z-10 min-h-0 flex-1 overflow-hidden px-4 py-4 font-mono text-sm sm:px-5 sm:py-5 sm:text-base lg:px-6 lg:py-6 lg:text-lg">
        {(startTyping || skipIntro) && <>
        <PromptLine className="text-slate-600 dark:text-slate-300">
          <span>{shown(0)}</span>
          {cursor('prompt')}
        </PromptLine>

        {line1 && (
          <div className="mt-2 text-slate-900 dark:text-slate-100">
            {line1}
            {cursor('typing-line1')}
          </div>
        )}

        {line2 && (
          <div className="mt-1 text-slate-600 dark:text-slate-300">
            {line2}
            {cursor('typing-line2')}
          </div>
        )}

        {step >= PHASES.indexOf('prompt2') && (
          <PromptLine className="mt-2 text-slate-600 dark:text-slate-300">
            <span>{shown(3)}</span>
            {cursor('prompt2')}
          </PromptLine>
        )}

        {asciiLines.length > 0 && (
          <div className="mt-2 whitespace-pre text-emerald-600/90 dark:text-emerald-400/90">
            {asciiLines.map((line, i) => (
              <div key={i}>{line}</div>
            ))}
            {cursor('typing-ascii', CURSOR_CLASS)}
          </div>
        )}

        {phase === 'done' && (
          <PromptLine className="mt-2 text-slate-600 dark:text-slate-300">
            {/* Solid once the intro is done: no motion that runs indefinitely. */}
            <span className="inline-block h-4 w-4 border-l-2 border-emerald-600 dark:border-emerald-400" />
          </PromptLine>
        )}
        </>}
      </div>
    </div>
  );
}
