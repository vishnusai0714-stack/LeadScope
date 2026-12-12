import type { ReactNode } from 'react';

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-8 w-8 place-items-center bg-accent text-[12px] font-bold tracking-[0.08em] text-white">
        LS
      </span>
      <span
        className={`font-display font-semibold uppercase tracking-[0.18em] text-ink ${
          compact ? 'text-[14px]' : 'text-[16px]'
        }`}
      >
        LeadScope
      </span>
    </div>
  );
}

export function AuthLayout({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-[1.08fr_0.92fr]">
      <section
        className="relative hidden flex-col justify-between overflow-hidden border-r border-border-strong bg-cover bg-center p-12 lg:flex xl:p-16"
        style={{
          backgroundImage:
            "linear-gradient(180deg, rgba(24,24,24,0.62) 0%, rgba(24,24,24,0.18) 42%, rgba(24,24,24,0.94) 100%), url('/leadscope-visual.jpg')",
        }}
      >
        <div className="absolute left-0 top-0 h-1 w-full bg-accent" aria-hidden="true" />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(24,24,24,0.78)_0%,rgba(24,24,24,0.1)_68%)]" aria-hidden="true" />
        <div className="relative z-10"><Brand /></div>

        <div className="relative z-10 max-w-2xl py-16">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[1.1px] text-muted">
            Business enquiry intelligence
          </p>
          <h1 className="mt-7 font-display text-[58px] font-medium leading-[1.02] tracking-[-1.2px] text-white xl:text-[72px] xl:tracking-[-1.6px]">
            TURN ENQUIRIES
            <br />
            INTO <span className="text-accent">MOMENTUM.</span>
          </h1>
          <div className="mt-10 h-px w-full bg-border-strong">
            <div className="h-px w-28 bg-accent" />
          </div>
          <p className="mt-8 max-w-md text-[15px] leading-7 text-muted">
            One workspace for discovery, research and follow-through. Built for teams that move
            with precision.
          </p>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-border-strong pt-5 font-mono text-[10px] uppercase tracking-[1.1px] text-muted">
          <span>BASIXERA TECH</span>
          <span>Precision / Speed / Clarity</span>
        </div>
      </section>

      <main className="flex min-h-screen flex-col">
        <header className="flex h-16 items-center justify-between border-b border-border-strong px-6 lg:hidden">
          <Brand compact />
          <span className="font-mono text-[10px] uppercase tracking-[1.1px] text-muted">Secure access</span>
        </header>

        <div className="flex flex-1 items-center px-6 py-12 sm:px-10 lg:px-14 xl:px-20">
          <div className="mx-auto w-full max-w-md">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-[1.1px] text-accent">
              {eyebrow}
            </p>
            <h2 className="mt-4 font-display text-[36px] font-medium leading-[1.1] tracking-[-0.36px] text-ink">
              {title}
            </h2>
            <p className="mt-3 text-[14px] leading-6 text-muted">{description}</p>
            <div className="mt-8">{children}</div>
          </div>
        </div>
      </main>
    </div>
  );
}
