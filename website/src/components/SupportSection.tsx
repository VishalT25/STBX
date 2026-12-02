import { ArrowUpRight, Coffee, Github } from 'lucide-react';
import { SITE } from '../config/site';

export function SupportSection() {
  return (
    <section id="support" className="border-t border-white/[0.08] py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="rounded-[24px] border border-white/[0.10] bg-[#18171b] p-8 sm:p-12">
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <h2 className="font-display text-3xl font-bold tracking-[-0.025em] text-[#f5f5f7] sm:text-4xl">
                Keep STBX free.
              </h2>
              <p className="mt-3 text-base leading-relaxed text-[#86868b]">
                STBX has no paywalls, ads, or subscriptions. If you find it useful, consider
                buying me a coffee to help cover development and hosting.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href={SITE.supportUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-[#e11d48] px-6 py-3 text-sm font-medium text-[#f5f5f7] transition-all duration-200 hover:bg-[#be123c] active:scale-[0.98]"
              >
                <Coffee className="h-4 w-4" />
                <span>Buy Me a Coffee</span>
                <ArrowUpRight className="h-4 w-4" />
              </a>

              <a
                href={SITE.githubRepoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.05] px-5 py-3 text-sm font-medium text-[#f5f5f7] transition-all duration-200 hover:bg-white/[0.09] active:scale-[0.98]"
              >
                <Github className="h-4 w-4" />
                <span>GitHub</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
