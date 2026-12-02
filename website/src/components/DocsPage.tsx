import { useState } from 'react';
import { ArrowRight, ChevronDown, Shield } from 'lucide-react';
import { FAQ_ITEMS, KEYBOARD_SHORTCUTS, SITE } from '../config/site';
import { GUIDES, getGuideBySlug } from '../data/guides';
import { getDocJsonLd, useSeo } from '../utils/seo';

interface DocsPageProps {
  onNavigate: (path: string) => void;
  guideSlug?: string;
}

const TOC_ITEMS = [
  { id: 'installation', label: '1. Installation' },
  { id: 'portal-setup', label: '2. Portal Setup' },
  { id: 'playback-features', label: '3. Playback & Features' },
  { id: 'shortcuts', label: '4. Keyboard Shortcuts' },
  { id: 'troubleshooting', label: '5. Troubleshooting & FAQ' },
  { id: 'legal-summary', label: '6. Legal & Acceptable Use' },
];

export function DocsPage({ onNavigate, guideSlug }: DocsPageProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const activeGuide = guideSlug ? getGuideBySlug(guideSlug) : undefined;

  useSeo(
    activeGuide
      ? {
          title: `${activeGuide.title} | STBX`,
          description: activeGuide.description,
          path: `/docs/${activeGuide.slug}`,
          type: 'article',
          jsonLd: getDocJsonLd({
            headline: activeGuide.title,
            description: activeGuide.description,
            path: `/docs/${activeGuide.slug}`,
            dateModified: activeGuide.updatedAt,
          }),
        }
      : {
          title: 'Documentation | STBX',
          description:
            'Install STBX on macOS, Windows, and Linux, connect Stalker or Ministra portals, and learn keyboard shortcuts and troubleshooting.',
          path: '/docs',
          type: 'article',
          jsonLd: getDocJsonLd({
            headline: 'STBX Documentation',
            description:
              'Complete setup, portal configuration, playback, and troubleshooting documentation for STBX.',
            path: '/docs',
            dateModified: '2026-12-02',
          }),
        }
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      {/* Header / Breadcrumb */}
      <div className="border-b border-white/[0.08] pb-8">
        <div className="flex items-center gap-2 text-xs text-[#86868b]">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="transition-colors hover:text-[#f5f5f7]"
          >
            Home
          </button>
          <span>/</span>
          <button
            type="button"
            onClick={() => onNavigate('/docs')}
            className="transition-colors hover:text-[#f5f5f7]"
          >
            Docs
          </button>
          {activeGuide && (
            <>
              <span>/</span>
              <span className="text-[#f5f5f7]">{activeGuide.shortTitle}</span>
            </>
          )}
        </div>

        <h1 className="mt-3 font-display text-3xl font-bold tracking-[-0.025em] text-[#f5f5f7] sm:text-5xl">
          {activeGuide ? activeGuide.title : 'Documentation'}
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#86868b]">
          {activeGuide
            ? activeGuide.description
            : 'Everything you need to install STBX, configure an authorized Stalker or Ministra portal, and navigate playback across macOS, Windows, and Linux.'}
        </p>
        {activeGuide && (
          <p className="mt-2 font-mono text-xs text-white/40">
            Updated {activeGuide.updatedAt} · {activeGuide.readTime}
          </p>
        )}
      </div>

      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[240px_1fr]">
        {/* Sticky Sidebar TOC + Guides Nav */}
        <aside className="space-y-6 lg:block">
          <div className="lg:sticky lg:top-24 space-y-6">
            <div>
              <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-white/40">
                Reference
              </div>
              <nav className="space-y-1" aria-label="Documentation sections">
                <button
                  type="button"
                  onClick={() => onNavigate('/docs')}
                  className={`block w-full rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors ${
                    !activeGuide
                      ? 'bg-white/[0.08] text-[#f5f5f7]'
                      : 'text-[#86868b] hover:bg-white/[0.05] hover:text-[#f5f5f7]'
                  }`}
                >
                  Overview &amp; Setup
                </button>
                {!activeGuide &&
                  TOC_ITEMS.map((item) => (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      className="block rounded-xl px-3 py-1.5 text-xs text-[#86868b] transition-colors hover:bg-white/[0.05] hover:text-[#f5f5f7]"
                    >
                      {item.label}
                    </a>
                  ))}
              </nav>
            </div>

            <div>
              <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-white/40">
                Guides
              </div>
              <nav className="space-y-1" aria-label="Guides">
                {GUIDES.map((g) => {
                  const isCurrent = activeGuide?.slug === g.slug;
                  return (
                    <button
                      key={g.slug}
                      type="button"
                      onClick={() => onNavigate(`/docs/${g.slug}`)}
                      className={`block w-full rounded-xl px-3 py-1.5 text-left text-xs transition-colors ${
                        isCurrent
                          ? 'bg-[#e11d48]/15 font-medium text-[#fb7185]'
                          : 'text-[#86868b] hover:bg-white/[0.05] hover:text-[#f5f5f7]'
                      }`}
                    >
                      {g.shortTitle}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/legal')}
                className="flex w-full items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-left text-xs font-medium text-[#f5f5f7] transition-colors hover:bg-white/[0.07]"
              >
                <Shield className="h-3.5 w-3.5 text-[#fb7185]" />
                <span>Full Legal &amp; Terms</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content: Either Individual Guide or Docs Overview */}
        {activeGuide ? (
          <article className="space-y-10">
            {activeGuide.sections.map((sec) => (
              <section key={sec.heading} className="space-y-3">
                <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#f5f5f7]">
                  {sec.heading}
                </h2>
                {sec.paragraphs.map((p, idx) => (
                  <p key={idx} className="text-sm leading-relaxed text-[#86868b]">
                    {p}
                  </p>
                ))}
                {sec.code && (
                  <pre className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#141316] p-4 font-mono text-xs text-[#f5f5f7]">
                    <code>{sec.code}</code>
                  </pre>
                )}
              </section>
            ))}

            {/* Cross-linked Related Guides */}
            <section className="border-t border-white/[0.08] pt-8">
              <h2 className="font-display text-lg font-semibold text-[#f5f5f7]">Related Guides</h2>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {activeGuide.relatedSlugs.map((relSlug) => {
                  const rel = getGuideBySlug(relSlug);
                  if (!rel) return null;
                  return (
                    <button
                      key={rel.slug}
                      type="button"
                      onClick={() => onNavigate(`/docs/${rel.slug}`)}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#18171b] p-4 text-left transition-colors hover:border-white/[0.14] hover:bg-[#201f24]"
                    >
                      <div>
                        <div className="text-xs font-semibold text-[#f5f5f7]">{rel.shortTitle}</div>
                        <div className="mt-1 line-clamp-2 text-[11px] text-[#86868b]">
                          {rel.description}
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-[#fb7185]" />
                    </button>
                  );
                })}
              </div>
            </section>
          </article>
        ) : (
          <div className="space-y-14">
            {/* 1. Installation */}
            <section id="installation" className="scroll-mt-24 space-y-5">
              <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#f5f5f7]">
                1. Installation &amp; First Launch
              </h2>
              <p className="text-sm leading-relaxed text-[#86868b]">
                Download the installer for your operating system from{' '}
                <a
                  href={SITE.githubReleasesUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#f5f5f7] underline decoration-white/25 underline-offset-4 hover:decoration-[#e11d48]"
                >
                  GitHub Releases
                </a>
                . STBX ships as a standalone desktop application with no external runtime required on
                macOS and Windows.
              </p>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-2xl border border-white/[0.08] bg-[#18171b] p-5">
                  <h3 className="font-display text-base font-semibold text-[#f5f5f7]">
                    macOS (.dmg)
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#86868b]">
                    Open the Universal <code className="font-mono text-white/80">.dmg</code> and
                    drag <strong className="text-[#f5f5f7]">STBX.app</strong> to Applications. If
                    macOS Gatekeeper blocks an unnotarized build, right-click the app and select{' '}
                    <strong className="text-[#f5f5f7]">Open</strong>, or allow it in{' '}
                    <strong className="text-[#f5f5f7]">
                      System Settings → Privacy &amp; Security
                    </strong>
                    .
                  </p>
                </div>

                <div className="rounded-2xl border border-white/[0.08] bg-[#18171b] p-5">
                  <h3 className="font-display text-base font-semibold text-[#f5f5f7]">
                    Windows (.msi / .exe)
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#86868b]">
                    Run the installer on Windows 10 (1809+) or Windows 11. Built on Microsoft Edge
                    WebView2 (pre-installed on Windows 11). If SmartScreen prompts, click{' '}
                    <strong className="text-[#f5f5f7]">More info → Run anyway</strong>.
                  </p>
                </div>

                <div className="rounded-2xl border border-white/[0.08] bg-[#18171b] p-5">
                  <h3 className="font-display text-base font-semibold text-[#f5f5f7]">
                    Linux (.AppImage / .deb)
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#86868b]">
                    For <code className="font-mono text-white/80">.AppImage</code>, run{' '}
                    <code className="font-mono text-white/80">chmod +x STBX*.AppImage</code> and
                    launch. For Ubuntu/Debian, install with{' '}
                    <code className="font-mono text-white/80">sudo apt install ./STBX*.deb</code>.
                    Ensure <code className="font-mono text-white/80">gst-plugins-good</code> and{' '}
                    <code className="font-mono text-white/80">gst-libav</code> are installed for
                    full codec support.
                  </p>
                </div>
              </div>
            </section>

            {/* 2. Portal Setup */}
            <section
              id="portal-setup"
              className="scroll-mt-24 space-y-5 border-t border-white/[0.08] pt-10"
            >
              <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#f5f5f7]">
                2. Connecting a Stalker / Ministra Portal
              </h2>
              <p className="text-sm leading-relaxed text-[#86868b]">
                STBX does not ship with any channels or subscriptions. On first launch, the Setup
                Wizard prompts you to configure your own authorized middleware portal.
              </p>

              <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#18171b] p-6">
                <div className="space-y-4 text-sm leading-relaxed text-[#86868b]">
                  <div>
                    <h3 className="font-semibold text-[#f5f5f7]">Step 1 — Enter Portal URL</h3>
                    <p className="mt-1">
                      Paste the portal URL provided by your authorized operator (typically ending in{' '}
                      <code className="font-mono text-white/80">/c/</code> or{' '}
                      <code className="font-mono text-white/80">
                        /stalker_portal/server/load.php
                      </code>
                      ).
                    </p>
                  </div>
                  <div>
                    <h3 className="font-semibold text-[#f5f5f7]">
                      Step 2 — Virtual MAG MAC Address
                    </h3>
                    <p className="mt-1">
                      Use the generated Infomir MAC address (beginning with{' '}
                      <code className="font-mono text-white/80">00:1A:79</code>) or enter the
                      registered MAC address bound to your account. You can also configure optional
                      Serial Number, Device ID, and STB Model (
                      <code className="font-mono text-white/80">MAG250</code> /{' '}
                      <code className="font-mono text-white/80">MAG254</code>) in{' '}
                      <strong className="text-[#f5f5f7]">Settings → Portal</strong>.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-semibold text-[#f5f5f7]">
                      Step 3 — Test Handshake &amp; Connect
                    </h3>
                    <p className="mt-1">
                      Click <strong className="text-[#f5f5f7]">Test Connection</strong> to verify
                      token negotiation, channel count, and portal latency, then click{' '}
                      <strong className="text-[#f5f5f7]">Save &amp; Connect</strong>. Multiple
                      portal profiles can be saved and switched from the sidebar.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* 3. Playback & Features */}
            <section
              id="playback-features"
              className="scroll-mt-24 space-y-5 border-t border-white/[0.08] pt-10"
            >
              <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#f5f5f7]">
                3. Playback, Search &amp; Subtitles
              </h2>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-white/[0.08] bg-[#18171b] p-5">
                  <h3 className="font-display text-base font-semibold text-[#f5f5f7]">
                    Live Search (As You Type)
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#86868b]">
                    Press{' '}
                    <kbd className="rounded bg-white/[0.08] px-1.5 py-0.5 font-mono text-white">
                      /
                    </kbd>{' '}
                    from anywhere to jump to the search bar. Results update as you type across Live
                    TV channels, VOD movies, and TV series.
                  </p>
                </div>

                <div className="rounded-2xl border border-white/[0.08] bg-[#18171b] p-5">
                  <h3 className="font-display text-base font-semibold text-[#f5f5f7]">
                    Subtitles &amp; Sync
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#86868b]">
                    Click the CC icon in the player bar to select embedded stream tracks, search
                    online subtitles, load local{' '}
                    <code className="font-mono text-white/80">.srt</code> or{' '}
                    <code className="font-mono text-white/80">.vtt</code> files, or adjust font
                    size, styling, and timing offset.
                  </p>
                </div>

                <div className="rounded-2xl border border-white/[0.08] bg-[#18171b] p-5">
                  <h3 className="font-display text-base font-semibold text-[#f5f5f7]">
                    Buffer Modes &amp; 4K Hardware Decode
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#86868b]">
                    In <strong className="text-[#f5f5f7]">Settings → Video</strong>, choose between{' '}
                    <strong className="text-[#f5f5f7]">Low Latency</strong>,{' '}
                    <strong className="text-[#f5f5f7]">Balanced</strong>, or{' '}
                    <strong className="text-[#f5f5f7]">Deep Buffer</strong> depending on your
                    network stability.
                  </p>
                </div>

                <div className="rounded-2xl border border-white/[0.08] bg-[#18171b] p-5">
                  <h3 className="font-display text-base font-semibold text-[#f5f5f7]">
                    AirPlay, Casting &amp; Subscription Tracker
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#86868b]">
                    Stream to Apple TV on macOS or compatible network devices on Windows/Linux. You
                    can also set your portal expiration date in{' '}
                    <strong className="text-[#f5f5f7]">Settings → About</strong> for renewal
                    reminders.
                  </p>
                </div>
              </div>
            </section>

            {/* 4. Keyboard Shortcuts */}
            <section
              id="shortcuts"
              className="scroll-mt-24 space-y-5 border-t border-white/[0.08] pt-10"
            >
              <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#f5f5f7]">
                4. Keyboard Shortcuts
              </h2>
              <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#18171b]">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-white/[0.08] bg-[#141316] text-xs uppercase tracking-wider text-white/40">
                    <tr>
                      <th className="px-4 py-3 font-medium">Key</th>
                      <th className="px-4 py-3 font-medium">Action</th>
                      <th className="hidden px-4 py-3 font-medium sm:table-cell">Context</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {KEYBOARD_SHORTCUTS.map((row) => (
                      <tr key={row.action} className="transition-colors hover:bg-white/[0.03]">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            {row.keys.map((k) => (
                              <kbd
                                key={k}
                                className="inline-flex min-w-[26px] items-center justify-center rounded-lg border border-white/[0.12] bg-white/[0.06] px-2 py-0.5 font-mono text-xs text-[#f5f5f7]"
                              >
                                {k}
                              </kbd>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[#f5f5f7]">{row.action}</td>
                        <td className="hidden px-4 py-3 text-xs text-[#86868b] sm:table-cell">
                          {row.context}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* 5. Troubleshooting & FAQ */}
            <section
              id="troubleshooting"
              className="scroll-mt-24 space-y-5 border-t border-white/[0.08] pt-10"
            >
              <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#f5f5f7]">
                5. Troubleshooting &amp; FAQ
              </h2>
              <div className="space-y-3">
                {FAQ_ITEMS.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div
                      key={item.question}
                      className="rounded-2xl border border-white/[0.08] bg-[#18171b] transition-colors hover:border-white/[0.14]"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaq(isOpen ? null : idx)}
                        aria-expanded={isOpen}
                        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                      >
                        <span className="text-sm font-medium text-[#f5f5f7]">{item.question}</span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-[#86868b] transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-[#fb7185]' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <div className="border-t border-white/[0.06] px-5 pb-4 pt-3 text-sm leading-relaxed text-[#86868b]">
                          {item.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 6. Legal Summary */}
            <section
              id="legal-summary"
              className="scroll-mt-24 space-y-4 border-t border-white/[0.08] pt-10"
            >
              <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-[#f5f5f7]">
                6. Legal &amp; Acceptable Use
              </h2>
              <p className="text-sm leading-relaxed text-[#86868b]">
                STBX is strictly a neutral, client-side media player. It does not host, provide,
                index, or endorse any media content or third-party IPTV subscriptions. Read the full{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('/legal')}
                  className="text-[#f5f5f7] underline decoration-white/25 underline-offset-4 hover:decoration-[#e11d48]"
                >
                  Legal Disclaimer, Terms of Use &amp; DMCA Policy
                </button>
                .
              </p>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
