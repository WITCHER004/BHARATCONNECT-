import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Newspaper } from 'lucide-react';

const LONDON_FOUR_DAYS = [
  {
    title: '19 FEBRUARY | THE BEGINNING OF CONNECTIONS',
    body: 'The summit opens with an introductory meet-and-greet, bringing delegates together through structured networking and meaningful introductions.',
  },
  {
    title: '20 FEBRUARY | THE STARTUP SHOWCASE',
    body: "The flagship business summit features keynote addresses, panel discussions, startup pitch presentations and opportunities to connect with investors and industry leaders. The day also celebrates India's creative identity through Airwalks.",
  },
  {
    title: '21 FEBRUARY | LEADERSHIP BEYOND BORDERS',
    body: 'An exclusive leadership and entrepreneurship orientation at Lucy Cavendish College, University of Cambridge, featuring a session by Derek Jones, Fellow of Lucy Cavendish College.',
  },
  {
    title: '22 FEBRUARY | RECOGNISING EXCELLENCE',
    body: 'The celebrations culminate with Bharat Gaurav Sanman felicitations and a gala dinner at the House of Lords, bringing together distinguished personalities, entrepreneurs, investors, artists and global stakeholders.',
  },
];

const HERITAGE_PARAGRAPHS = [
  "Bharat Connect is part of a larger vision that extends beyond commerce. Through Bharat Mahotsav, India's rich cultural heritage, indigenous craftsmanship, fashion and artistic traditions find a place on the international stage.",
  "Swadeshi Manch celebrates India's homegrown products, artisans, handlooms and indigenous creativity, while Swadeshi Parade and Airwalks bring traditional craftsmanship and contemporary fashion together.",
  'The Bharat Gaurav Sanman recognises individuals whose achievements, leadership and contributions have created a meaningful impact across society, culture, enterprise and public life.',
  'It is a celebration of an India where tradition meets innovation and cultural identity meets global recognition.',
];

const STAKEHOLDER_PARAGRAPHS = [
  'For startups, Bharat Connect offers a platform to gain international visibility, engage with potential investors, explore new markets and build strategic relationships.',
  "For investors and industry leaders, it creates opportunities to discover emerging businesses, explore collaborations and engage with India's expanding entrepreneurial ecosystem.",
  "For sponsors and business associates, it presents an opportunity to strengthen brand positioning, connect with influential stakeholders and become part of an international platform celebrating India's growth story.",
  'The objective is not simply to bring people together, but to create relationships and opportunities that continue long after the event concludes.',
];

function ChronicleMasthead({ editionLeft, editionRight, datelineLeft, datelineCenter, datelineRight }) {
  return (
    <header>
      <div className="flex items-end justify-between gap-4 text-[10px] sm:text-[11px] uppercase tracking-[0.12em] text-[var(--ink-2)]">
        <span className="hidden sm:block w-44">{editionLeft}</span>
        <p className="news-masthead flex-1 text-center text-[20px] xs:text-[26px] sm:text-[38px] md:text-[46px] normal-case tracking-normal text-[var(--ink)] leading-tight">
          The Bharat Connect Chronicle
        </p>
        <span className="hidden sm:block w-44 text-right">{editionRight}</span>
      </div>
      <div className="mt-3 news-rule-double" />
      <div className="py-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[10px] sm:text-[11px] uppercase tracking-[0.14em] text-[var(--ink-2)] border-b border-[var(--rule)]">
        <span>{datelineLeft}</span>
        {datelineCenter && <span className="hidden md:inline">{datelineCenter}</span>}
        {datelineRight && <span>{datelineRight}</span>}
      </div>
    </header>
  );
}

function ChronicleSidebar({ onNavigate }) {
  return (
    <aside className="lg:col-span-4 lg:pl-8 lg:border-l border-t lg:border-t-0 border-[var(--rule)]/40 pt-6 lg:pt-0 flex flex-col">
      <div className="text-center border-y-2 border-[var(--rule)] py-4">
        <p className="text-[34px] sm:text-[40px] font-bold leading-tight tracking-[-0.02em]">
          Rs 100 Crore<sup className="text-[0.55em] font-semibold align-baseline relative -top-[0.18em] ml-0.5">+</sup>
        </p>
        <p className="mt-2 text-[13px] italic text-[var(--ink-2)]">India-UAE bilateral commerce under CEPA</p>
      </div>

      <p className="mt-5 text-[11px] uppercase tracking-[0.16em] font-bold">Inside</p>
      <ul className="mt-2 text-[15px] divide-y divide-[var(--rule)]/25">
        <li>
          <button
            type="button"
            data-nav-link="true"
            onClick={(e) => {
              e.stopPropagation();
              onNavigate('schedule');
            }}
            className="news-link w-full flex items-baseline gap-2 py-2.5 text-left"
          >
            <span>Upcoming Yashobhoomi Program</span>
            <span className="flex-1 border-b border-dotted border-[var(--rule)]/50 translate-y-[-3px]" aria-hidden="true" />
            <span aria-hidden="true">→</span>
          </button>
        </li>
        <li>
          <button
            type="button"
            data-nav-link="true"
            onClick={(e) => {
              e.stopPropagation();
              onNavigate('exhibition');
            }}
            className="news-link w-full flex items-baseline gap-2 py-2.5 text-left"
          >
            <span>Exhibition stall packages</span>
            <span className="flex-1 border-b border-dotted border-[var(--rule)]/50 translate-y-[-3px]" aria-hidden="true" />
            <span aria-hidden="true">→</span>
          </button>
        </li>
      </ul>
    </aside>
  );
}

function NewspaperModal({ onClose, onNavigate }) {
  const closeRef = useRef(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  const navigateFromPaper = (route) => {
    onClose();
    onNavigate(route);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[85] flex items-start justify-center p-2 sm:p-6 overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label="The Bharat Connect Chronicle — Full Special London Edition"
    >
      <div className="fixed inset-0 bg-black/75 backdrop-blur-sm animate-fade-in" onClick={onClose} />

      <div className="relative z-10 w-full max-w-5xl my-2 sm:my-6 pm-modal shadow-[0_32px_90px_-12px_rgba(0,0,0,0.85)]">
        {/* Reader bar above the newspaper sheet */}
        <div className="sticky top-0 z-20 flex items-center justify-between gap-3 px-4 py-2.5 bg-[#1b1814]/95 text-[#efe9dc] border-b border-[#D9B36A]/35 backdrop-blur-md">
          <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#e6c47f]">
            <Newspaper className="w-3.5 h-3.5" strokeWidth={1.6} />
            The Bharat Connect Chronicle · Special London Edition
          </span>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close newspaper"
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md text-xs font-mono uppercase tracking-wider text-[#efe9dc]/90 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <span className="hidden sm:inline">Close</span>
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        {/* Full Broadsheet Newspaper Spread */}
        <article className="news-paper px-4 py-6 sm:px-10 sm:py-10">
          <div className="border border-[var(--rule)]/35 p-3 sm:p-6">
            <ChronicleMasthead
              editionLeft="Special Edition | London 2027"
              editionRight="19–22 February 2027"
              datelineLeft="London, United Kingdom"
              datelineCenter="India Meets The World"
              datelineRight="Special London Edition"
            />

            {/* Lead Story & Sidebar */}
            <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-0">
              <div className="lg:col-span-8 lg:pr-8">
                <p className="text-[11px] uppercase tracking-[0.16em] font-bold">
                  19–22 February 2027 | India Meets The World
                </p>
                <h2 className="mt-2 text-[28px] sm:text-[42px] font-bold leading-[1.04] tracking-[-0.015em]">
                  FROM INDIAN INNOVATION TO GLOBAL OPPORTUNITY
                </h2>
                <p className="mt-3 text-[17px] sm:text-[20px] italic leading-snug text-[var(--ink-2)]">
                  Taking India&apos;s entrepreneurial ambition to the international stage.
                </p>
                <div className="news-columns mt-4 pt-3 border-t border-[var(--rule)]/30 sm:columns-2 text-[15.5px] leading-[1.62]">
                  <p className="news-dropcap mb-3">
                    India&apos;s entrepreneurial story is no longer confined by borders. With innovation accelerating
                    across industries and homegrown businesses increasingly looking towards international markets, a
                    new chapter of global collaboration is taking shape.
                  </p>
                  <p>
                    Bharat Connect 2027, scheduled to take place in London from 19–22 February, aims to bring this
                    ambition to the global stage. Bringing together entrepreneurs, investors, industry leaders,
                    policymakers and international stakeholders, the platform seeks to create meaningful connections
                    between India&apos;s growing business ecosystem and global opportunities.
                  </p>
                </div>
              </div>

              <ChronicleSidebar onNavigate={navigateFromPaper} />
            </div>

            {/* Where Ideas Meet Investment */}
            <div className="mt-8 pt-6 news-rule-double">
              <h3 className="text-[20px] sm:text-[24px] font-bold tracking-[0.02em] uppercase">
                WHERE IDEAS MEET INVESTMENT
              </h3>
              <div className="news-columns mt-3 sm:columns-3 text-[14.5px] leading-[1.62]">
                <p className="mb-3">
                  At the heart of Bharat Connect lies its Startup Showcase, aligned with the vision and objectives of
                  the Government of India&apos;s Startup India initiative and DPIIT.
                </p>
                <p className="mb-3">
                  With 50+ startups expected to participate, the showcase will provide a platform for emerging Indian
                  enterprises to present their innovations, technologies, products and business models before an
                  international audience.
                </p>
                <p>
                  From investor engagement and strategic networking to potential business partnerships and
                  international market access, the initiative aims to turn promising conversations into meaningful
                  opportunities.
                </p>
              </div>
              <p className="mt-5 py-2.5 border-y-2 border-[var(--rule)] text-center text-[11px] sm:text-[12px] font-bold uppercase tracking-[0.16em]">
                50+ STARTUPS | GLOBAL INVESTOR ACCESS | INTERNATIONAL COLLABORATION
              </p>
            </div>

            {/* Four Days. One Global Vision. */}
            <div className="mt-8">
              <h3 className="text-[20px] sm:text-[24px] font-bold tracking-[0.02em] uppercase">
                FOUR DAYS. ONE GLOBAL VISION.
              </h3>
              <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-y border-[var(--rule)] divide-y sm:divide-y-0 sm:gap-x-6 lg:gap-x-0 lg:divide-x divide-[var(--rule)]/35">
                {LONDON_FOUR_DAYS.map((day) => (
                  <div key={day.title} className="py-4 lg:px-4 first:lg:pl-0 last:lg:pr-0">
                    <h4 className="text-[12px] font-bold uppercase tracking-[0.1em] leading-snug">
                      {day.title}
                    </h4>
                    <p className="mt-2 text-[14px] leading-[1.58] text-[var(--ink-2)]">{day.body}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Heritage & Stakeholders */}
            <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-7 lg:gap-0">
              <div className="lg:pr-8">
                <h3 className="text-[20px] sm:text-[24px] font-bold tracking-[0.02em] uppercase">
                  WHERE BUSINESS MEETS BHARAT&apos;S HERITAGE
                </h3>
                <div className="mt-3 space-y-3 text-[14.5px] leading-[1.62] text-justify">
                  {HERITAGE_PARAGRAPHS.map((text) => (
                    <p key={text}>{text}</p>
                  ))}
                </div>
              </div>

              <div className="lg:pl-8 lg:border-l border-t lg:border-t-0 border-[var(--rule)]/40 pt-6 lg:pt-0">
                <h3 className="text-[20px] sm:text-[24px] font-bold tracking-[0.02em] uppercase">
                  AN OPPORTUNITY FOR EVERY STAKEHOLDER
                </h3>
                <div className="mt-3 space-y-3 text-[14.5px] leading-[1.62] text-justify">
                  {STAKEHOLDER_PARAGRAPHS.map((text) => (
                    <p key={text}>{text}</p>
                  ))}
                </div>
              </div>
            </div>

            {/* Closing Broadsheet Banner */}
            <footer className="mt-8 pt-6 news-rule-double text-center">
              <h3 className="text-[22px] sm:text-[32px] font-bold leading-tight tracking-[-0.01em] uppercase">
                INDIA&apos;S STORY DESERVES A GLOBAL STAGE.
              </h3>
              <div className="mt-3 max-w-3xl mx-auto space-y-2.5 text-[15px] leading-[1.62] text-[var(--ink-2)]">
                <p>
                  The future belongs to those who build connections, embrace collaboration and turn ambition into
                  action.
                </p>
                <p>
                  Bharat Connect London 2027 is an invitation to be part of that journey — to discover emerging ideas,
                  celebrate Indian excellence and explore the possibilities of a more connected global business
                  ecosystem.
                </p>
              </div>
              <p className="mt-5 text-[11px] sm:text-[12px] font-bold uppercase tracking-[0.16em]">
                19–22 FEBRUARY 2027 | LONDON, UNITED KINGDOM
              </p>
              <p className="mt-2 text-[15px] sm:text-[17px] font-bold uppercase tracking-[0.18em]">
                CONNECT. COLLABORATE. EXPAND.
              </p>
              <p className="mt-1.5 text-[15px] font-bold">One India. One Vision. One Future.</p>
              <p className="mt-3 pt-3 border-t border-[var(--rule)]/40 text-[12px] italic text-[var(--ink-2)]">
                The Bharat Connect Chronicle | Special London Edition
              </p>
            </footer>
          </div>
        </article>
      </div>
    </div>,
    document.body,
  );
}

/**
 * Compact cropped newspaper clipping on the home page; clicking anywhere on the
 * paper (except navigation links) opens the full Special London 2027 newspaper modal.
 */
export default function BharatConnectChronicle({ onNavigate }) {
  const [paperOpen, setPaperOpen] = useState(false);
  const triggerRef = useRef(null);

  const openPaper = () => setPaperOpen(true);
  const closePaper = () => {
    setPaperOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  const handleClippingClick = (e) => {
    if (e.target.closest('button[data-nav-link], a')) return;
    openPaper();
  };

  return (
    <>
      <div className="mt-12 news-clip-shadow relative">
        {/* push pin holding the clipping to the board */}
        <svg
          className="absolute z-10 left-2 sm:left-7 -top-4 w-11 h-12 pointer-events-none"
          viewBox="0 0 44 48"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="pin-head" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#ff8a7a" />
              <stop offset="45%" stopColor="#d7261b" />
              <stop offset="100%" stopColor="#7a0f0a" />
            </radialGradient>
            <linearGradient id="pin-needle" x1="0" x2="1">
              <stop offset="0%" stopColor="#8d8d8d" />
              <stop offset="50%" stopColor="#e6e6e6" />
              <stop offset="100%" stopColor="#6d6d6d" />
            </linearGradient>
          </defs>
          <ellipse cx="27" cy="36" rx="11" ry="4" fill="rgba(0,0,0,0.28)" />
          <path d="M20.5 26 L22 39 L23.5 26 Z" fill="url(#pin-needle)" />
          <ellipse cx="22" cy="25" rx="7" ry="2.6" fill="#8e140d" />
          <path d="M16 18 Q22 21 28 18 L27 25 Q22 27.5 17 25 Z" fill="#b51d14" />
          <circle cx="22" cy="13" r="11" fill="url(#pin-head)" />
          <ellipse cx="18" cy="8.5" rx="3.6" ry="2.4" fill="rgba(255,255,255,0.55)" transform="rotate(-25 18 8.5)" />
        </svg>

        <article
          onClick={handleClippingClick}
          className="news-clip px-4 py-6 sm:px-9 sm:py-9 cursor-pointer group"
        >
          <ChronicleMasthead
            editionLeft="Summit Edition"
            editionRight="Vol. I · No. 2026"
            datelineLeft="New Delhi · Yashobhoomi"
            datelineCenter="CEPA and Bilateral Investment Treaty Framework"
          />

          <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-0">
            {/* Cropped front-page preview */}
            <div className="lg:col-span-8 lg:pr-8">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11px] uppercase tracking-[0.16em] font-bold">
                <span>Special Edition | London 2027</span>
                <span className="text-[var(--ink-2)]">19–22 February 2027 | India Meets The World</span>
              </div>
              <h3 className="mt-2 text-[28px] sm:text-[38px] font-bold leading-[1.06] tracking-[-0.01em]">
                FROM INDIAN INNOVATION TO GLOBAL OPPORTUNITY
              </h3>
              <p className="mt-3 text-[17px] sm:text-[19px] italic leading-snug text-[var(--ink-2)]">
                Taking India&apos;s entrepreneurial ambition to the international stage.
              </p>

              {/* Cropped excerpt with soft paper fade */}
              <div className="relative mt-4 pt-3 border-t border-[var(--rule)]/30 max-h-32 overflow-hidden">
                <p className="news-columns news-dropcap sm:columns-2 text-[15px] leading-[1.55]">
                  India&apos;s entrepreneurial story is no longer confined by borders. With innovation accelerating
                  across industries and homegrown businesses increasingly looking towards international markets, a new
                  chapter of global collaboration is taking shape. Bharat Connect 2027, scheduled to take place in
                  London from 19–22 February, aims to bring this ambition to the global stage.
                </p>
                <div
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#efe9dc] via-[#efe9dc]/85 to-transparent"
                  aria-hidden="true"
                />
              </div>

              <div className="mt-3 pt-2.5 border-t border-[var(--rule)]/30 flex items-center justify-between gap-4">
                <button
                  ref={triggerRef}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openPaper();
                  }}
                  className="news-link inline-flex items-center gap-2 text-[13px] sm:text-[14px] font-bold uppercase tracking-[0.1em]"
                >
                  <span>Read full Special London Edition</span>
                  <span aria-hidden="true">→</span>
                </button>
                <span className="hidden sm:inline text-[11px] italic text-[var(--ink-2)]">
                  Click anywhere on the paper to open full broadsheet
                </span>
              </div>
            </div>

            <ChronicleSidebar onNavigate={onNavigate} />
          </div>
        </article>
      </div>

      {paperOpen && typeof document !== 'undefined' && (
        <NewspaperModal onClose={closePaper} onNavigate={onNavigate} />
      )}
    </>
  );
}
