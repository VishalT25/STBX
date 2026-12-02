import { Shield } from 'lucide-react';
import { SITE } from '../config/site';

interface LegalPageProps {
  onNavigate: (path: string) => void;
}

export function LegalPage({ onNavigate }: LegalPageProps) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="border-b border-white/[0.08] pb-8">
        <div className="inline-flex items-center gap-2 text-xs font-medium text-[#fb7185]">
          <Shield className="h-4 w-4" />
          <span>Legal &amp; Compliance</span>
        </div>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-[-0.025em] text-[#f5f5f7] sm:text-5xl">
          Legal Disclaimer &amp; Terms of Use
        </h1>
        <p className="mt-3 text-sm text-[#86868b]">
          Effective for STBX v{SITE.version} and all official distributions.
        </p>
      </div>

      <div className="mt-10 space-y-10 text-sm leading-relaxed text-[#86868b]">
        <section className="space-y-3">
          <h2 className="font-display text-xl font-semibold text-[#f5f5f7]">
            1. Neutral Software Utility (No Content Provided)
          </h2>
          <p>
            STBX is strictly an independent, general-purpose, client-side media player software
            utility (comparable to a standard web browser or local media player such as VLC). STBX is
            designed solely to render user-supplied media streams and interface with user-configured
            Stalker / Ministra middleware endpoints.
          </p>
          <p>
            No television channels, movies, series, playlists, EPG feeds, or third-party portal
            credentials are bundled with, pre-installed in, or distributed alongside STBX.
          </p>
        </section>

        <section className="space-y-3 border-t border-white/[0.08] pt-8">
          <h2 className="font-display text-xl font-semibold text-[#f5f5f7]">
            2. Zero Hosting, Indexing, or Distribution
          </h2>
          <p>
            STBX and its developer(s) do <strong className="text-[#f5f5f7]">not</strong> host,
            store, cache, index, scrape, aggregate, broadcast, retransmit, sell, resell, or link to
            any video streams, television channels, audio feeds, or copyrighted works. STBX operates
            no content servers and exercises no control over any external servers or streams
            accessed by a user.
          </p>
        </section>

        <section className="space-y-3 border-t border-white/[0.08] pt-8">
          <h2 className="font-display text-xl font-semibold text-[#f5f5f7]">
            3. No Affiliation or Endorsement
          </h2>
          <p>
            STBX has <strong className="text-[#f5f5f7]">no affiliation, partnership, sponsorship,
            or association</strong> of any kind with any third-party IPTV service provider, content
            distributor, broadcaster, or Stalker/Ministra middleware operator. Any reference to
            protocol standards (such as Stalker, Ministra, or Infomir MAG hardware identifiers) is
            solely for technical interoperability.
          </p>
        </section>

        <section className="space-y-3 border-t border-white/[0.08] pt-8">
          <h2 className="font-display text-xl font-semibold text-[#f5f5f7]">
            4. Exclusive User Responsibility &amp; Lawful Use
          </h2>
          <p>
            By downloading, installing, or using STBX, you acknowledge and agree that you are{' '}
            <strong className="text-[#f5f5f7]">solely and exclusively responsible</strong> for:
          </p>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              Supplying your own portal URLs, MAC addresses, and stream sources.
            </li>
            <li>
              Verifying that you possess valid, lawful authorization, licenses, or subscriptions for
              any media or streams you configure or access through STBX.
            </li>
            <li>
              Complying with all applicable local, national, and international copyright,
              intellectual property, and telecommunications laws.
            </li>
          </ul>
          <p>
            STBX strictly prohibits and does not condone, encourage, or facilitate the unauthorized
            streaming, reproduction, or distribution of copyrighted material.
          </p>
        </section>

        <section className="space-y-3 border-t border-white/[0.08] pt-8">
          <h2 className="font-display text-xl font-semibold text-[#f5f5f7]">
            5. DMCA &amp; Copyright Notice Policy
          </h2>
          <p>
            Because STBX is a client-only software application that neither hosts nor transmits
            media content and has no control over third-party servers, STBX has no technical ability
            to remove, block, or disable third-party streams. Any copyright or DMCA takedown notice
            concerning third-party streams must be directed to the respective stream host, portal
            operator, or infrastructure provider.
          </p>
        </section>

        <section className="space-y-3 border-t border-white/[0.08] pt-8">
          <h2 className="font-display text-xl font-semibold text-[#f5f5f7]">
            6. Disclaimer of Warranties, Limitation of Liability &amp; Indemnification
          </h2>
          <p>
            STBX IS PROVIDED FREE OF CHARGE ON AN &ldquo;AS IS&rdquo; AND &ldquo;AS
            AVAILABLE&rdquo; BASIS, WITHOUT WARRANTIES OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING
            BUT NOT LIMITED TO WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, OR
            NON-INFRINGEMENT.
          </p>
          <p>
            TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, IN NO EVENT SHALL THE AUTHOR(S) OR
            CONTRIBUTORS OF STBX BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY,
            OR CONSEQUENTIAL DAMAGES ARISING OUT OF THE USE OR INABILITY TO USE THE SOFTWARE, OR OUT
            OF ANY THIRD-PARTY CONTENT ACCESSED BY THE USER.
          </p>
          <p>
            You agree to indemnify, defend, and hold harmless the author(s) and contributors of STBX
            from and against any claims, liabilities, damages, losses, or expenses arising from your
            use of STBX, your configured portal credentials, or your violation of these terms or any
            third-party rights.
          </p>
        </section>

        <div className="border-t border-white/[0.08] pt-8">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="rounded-full border border-white/[0.14] bg-white/[0.05] px-5 py-2 text-xs font-medium text-[#f5f5f7] transition-colors hover:bg-white/[0.09]"
          >
            ← Back to Home
          </button>
        </div>
      </div>
    </div>
  );
}
