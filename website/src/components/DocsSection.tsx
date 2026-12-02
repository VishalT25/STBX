import { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  HelpCircle,
  Keyboard,
  Scale,
  Server,
  ShieldCheck,
} from 'lucide-react';
import { FAQ_ITEMS, KEYBOARD_SHORTCUTS } from '../config/site';

type DocTab = 'getting-started' | 'portal-setup' | 'shortcuts' | 'faq' | 'legal';

const DOC_TABS: { id: DocTab; label: string; icon: typeof BookOpen }[] = [
  { id: 'getting-started', label: 'Getting Started', icon: BookOpen },
  { id: 'portal-setup', label: 'Portal & MAC Setup', icon: Server },
  { id: 'shortcuts', label: 'Keyboard Shortcuts', icon: Keyboard },
  { id: 'faq', label: 'Troubleshooting & FAQ', icon: HelpCircle },
  { id: 'legal', label: 'Legal & Disclaimer', icon: Scale },
];

export function DocsSection() {
  const [activeTab, setActiveTab] = useState<DocTab>('getting-started');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  return (
    <section id="docs" className="border-t border-white/[0.08] py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl font-bold tracking-[-0.025em] text-[#f5f5f7] sm:text-4xl">
            Documentation
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#86868b]">
            Everything you need to connect your Stalker or Ministra portal, master keyboard
            navigation, and diagnose stream health.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-[260px_1fr]">
          {/* macOS-style Source List Navigation */}
          <nav
            className="flex flex-row gap-1.5 overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#141316] p-2 lg:flex-col lg:self-start"
            aria-label="Documentation sections"
          >
            {DOC_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-all duration-150 ${
                    isActive
                      ? 'bg-[#e11d48] text-[#f5f5f7]'
                      : 'text-[#86868b] hover:bg-white/[0.05] hover:text-[#f5f5f7]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Documentation Content Panel */}
          <div className="rounded-2xl border border-white/[0.08] bg-[#18171b] p-6 sm:p-8">
            {activeTab === 'getting-started' && (
              <div className="space-y-6">
                <div>
                  <h3 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#f5f5f7]">
                    Getting Started
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#86868b]">
                    Install the native desktop release for your platform, or run STBX from source
                    with the built-in Node.js Stalker proxy server.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-xl border border-white/[0.08] bg-[#141316] p-4">
                    <div className="text-xs font-medium text-[#fb7185]">Step 1</div>
                    <div className="mt-1 font-display text-base font-semibold text-[#f5f5f7]">
                      Install STBX
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#86868b]">
                      Download the latest <span className="font-mono text-[#f5f5f7]">.dmg</span>,{' '}
                      <span className="font-mono text-[#f5f5f7]">.msi</span>, or{' '}
                      <span className="font-mono text-[#f5f5f7]">.AppImage</span> from GitHub
                      Releases and launch the app.
                    </p>
                  </div>

                  <div className="rounded-xl border border-white/[0.08] bg-[#141316] p-4">
                    <div className="text-xs font-medium text-[#fb7185]">Step 2</div>
                    <div className="mt-1 font-display text-base font-semibold text-[#f5f5f7]">
                      Configure Portal
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#86868b]">
                      Open Portal Setup on first launch, enter your Stalker portal URL and
                      registered MAG MAC address.
                    </p>
                  </div>

                  <div className="rounded-xl border border-white/[0.08] bg-[#141316] p-4">
                    <div className="text-xs font-medium text-[#fb7185]">Step 3</div>
                    <div className="mt-1 font-display text-base font-semibold text-[#f5f5f7]">
                      Verify &amp; Stream
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#86868b]">
                      Run the built-in diagnostic handshake ping, save your profile, and start
                      watching in 4K UHD.
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-[#0d0c0e] p-4">
                  <div className="text-xs font-medium text-[#86868b]">
                    Running from source (Developers)
                  </div>
                  <pre className="mt-2.5 overflow-x-auto font-mono text-xs leading-relaxed text-[#f5f5f7]">
{`npm run install:all
npm run dev
# Frontend Client -> http://localhost:5173
# Proxy Server    -> http://localhost:3001`}
                  </pre>
                </div>
              </div>
            )}

            {activeTab === 'portal-setup' && (
              <div className="space-y-6">
                <div>
                  <h3 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#f5f5f7]">
                    Portal &amp; MAC Setup
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#86868b]">
                    STBX communicates with Stalker and Ministra middleware portals by emulating an
                    Infomir MAG250/254 set-top box through its local proxy transceiver.
                  </p>
                </div>

                <ol className="space-y-4">
                  <li className="rounded-xl border border-white/[0.08] bg-[#141316] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-semibold text-[#f5f5f7]">
                        1. Enter your Stalker Portal URL
                      </span>
                      <span className="font-mono text-xs text-white/40">
                        /stalker_portal/server/load.php
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-[#86868b]">
                      Paste the exact portal address provided by your IPTV operator in Settings
                      under Portal Endpoint.
                    </p>
                  </li>

                  <li className="rounded-xl border border-white/[0.08] bg-[#141316] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-semibold text-[#f5f5f7]">
                        2. Bind your Infomir MAC Address
                      </span>
                      <span className="font-mono text-xs text-[#10b981]">00:1A:79:XX:XX:XX</span>
                    </div>
                    <p className="mt-1.5 text-sm text-[#86868b]">
                      Enter the virtual hardware MAC address registered with your subscription. STBX
                      automatically injects the <span className="font-mono text-xs">User-Agent</span>{' '}
                      and <span className="font-mono text-xs">Cookie: mac=...</span> headers.
                    </p>
                  </li>

                  <li className="rounded-xl border border-white/[0.08] bg-[#141316] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-semibold text-[#f5f5f7]">
                        3. Run Diagnostic Handshake
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs text-[#10b981]">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Token Ready</span>
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-[#86868b]">
                      Click Test Connection to verify token negotiation, genre index loading, and
                      subscription expiration status before saving.
                    </p>
                  </li>
                </ol>
              </div>
            )}

            {activeTab === 'shortcuts' && (
              <div>
                <h3 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#f5f5f7]">
                  Keyboard Shortcuts
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#86868b]">
                  Navigate channels, inspect stream telemetry, and control playback without leaving
                  your keyboard.
                </p>

                <div className="mt-6 overflow-hidden rounded-xl border border-white/[0.08]">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-white/[0.08] bg-[#141316] text-xs font-medium text-[#86868b]">
                        <th className="px-4 py-3">Key</th>
                        <th className="px-4 py-3">Action</th>
                        <th className="hidden px-4 py-3 sm:table-cell">Context</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {KEYBOARD_SHORTCUTS.map((shortcut) => (
                        <tr
                          key={shortcut.action}
                          className="transition-colors hover:bg-white/[0.03]"
                        >
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {shortcut.keys.map((key) => (
                                <kbd
                                  key={key}
                                  className="inline-flex min-w-[28px] items-center justify-center rounded-lg border border-white/[0.14] bg-[#141316] px-2 py-1 font-mono text-xs font-medium text-[#f5f5f7]"
                                >
                                  {key}
                                </kbd>
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-medium text-[#f5f5f7]">
                            {shortcut.action}
                          </td>
                          <td className="hidden px-4 py-3 text-[#86868b] sm:table-cell">
                            {shortcut.context}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === 'faq' && (
              <div>
                <h3 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#f5f5f7]">
                  Troubleshooting &amp; FAQ
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#86868b]">
                  Common questions about Stalker handshakes, VOD playback, and local casting.
                </p>

                <div className="mt-6 divide-y divide-white/[0.08] rounded-xl border border-white/[0.08] bg-[#141316]">
                  {FAQ_ITEMS.map((item, idx) => {
                    const isOpen = openFaqIndex === idx;
                    return (
                      <div key={item.question}>
                        <button
                          type="button"
                          onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                          className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-white/[0.03]"
                          aria-expanded={isOpen}
                        >
                          <span className="text-sm font-medium text-[#f5f5f7]">
                            {item.question}
                          </span>
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 text-[#86868b] transition-transform duration-200 ${
                              isOpen ? 'rotate-180 text-[#f5f5f7]' : ''
                            }`}
                          />
                        </button>
                        {isOpen && (
                          <div className="px-5 pb-4 text-sm leading-relaxed text-[#86868b]">
                            {item.answer}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {activeTab === 'legal' && (
              <div className="space-y-5">
                <div>
                  <h3 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#f5f5f7]">
                    Legal &amp; Content Disclaimer
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#86868b]">
                    STBX is strictly an independent client media player application.
                  </p>
                </div>

                <ul className="space-y-3 rounded-xl border border-white/[0.08] bg-[#141316] p-5 text-sm leading-relaxed text-[#86868b]">
                  <li className="flex gap-3">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#e11d48]" />
                    <span>
                      STBX does <strong className="font-medium text-[#f5f5f7]">not</strong> supply,
                      host, broadcast, distribute, or resell any media content, television streams,
                      or playlists.
                    </span>
                  </li>
                  <li className="flex gap-3">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#e11d48]" />
                    <span>
                      STBX has no affiliation with any third-party IPTV providers or
                      Stalker/Ministra middleware operators.
                    </span>
                  </li>
                  <li className="flex gap-3">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#e11d48]" />
                    <span>Users must configure their own lawful, authorized subscriptions.</span>
                  </li>
                  <li className="flex gap-3">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#e11d48]" />
                    <span>
                      STBX does not endorse or condone the unauthorized streaming of copyrighted
                      material.
                    </span>
                  </li>
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
