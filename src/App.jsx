import { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import IntroSplash from './components/IntroSplash';
import HomePage from './pages/HomePage';
import SchedulePage from './pages/SchedulePage';
import ExhibitionPage from './pages/ExhibitionPage';
import ExperiencePage from './pages/ExperiencePage';
import RegistrationPage from './pages/RegistrationPage';
import StartupPage from './pages/StartupPage';
import CollaborationPage from './pages/CollaborationPage';
import QueryPage from './pages/QueryPage';
import PanelsPage from './pages/PanelsPage';
import StartupsPage from './pages/StartupsPage';
import AimfPage from './pages/AimfPage';
import AimfRegistrationPage from './pages/AimfRegistrationPage';
import LoginPage from './pages/LoginPage';
import AdminApp from './admin/AdminApp';
import { PANEL_IDS } from './data/panels';

const VALID_PAGES = ['home', 'schedule', 'exhibition', 'experience', 'aimf', 'aimf-register', 'dpiit', 'dpiit-register', 'register', 'startup', 'startups', 'collaborate', 'query', 'login', 'admin', ...PANEL_IDS];
const TERMS_PORTAL_PAGES = ['register', 'startup', 'aimf', 'aimf-register', 'dpiit', 'dpiit-register', 'collaborate', 'exhibition', 'query'];

const PAGE_SEO = {
  home: {
    title: 'Bharat Connect 2026 | Bharat-Arab Business Conclave | IACCIA',
    desc: 'Bharat-Arab Business Conclave 2026 by IACCIA. Advancing bilateral trade & investment across India & 22 Arab nations. Dec 18-19, 2026, Yashobhoomi, New Delhi.',
  },
  schedule: {
    title: 'Programme & Schedule | Bharat Connect 2026',
    desc: 'Explore the full two-day conclave programme: ministerial plenaries, CEPA bilateral trade roundtables, and VIP deal-making suites.',
  },
  exhibition: {
    title: 'Exhibition & Pavilions Floorplan | Bharat Connect 2026',
    desc: 'Interactive floorplan of Palash Hall, Yashobhoomi. Book country pavilions, state stalls, and sovereign investment booths.',
  },
  experience: {
    title: 'Conclave Experience & Cultural Gala | Bharat Connect 2026',
    desc: 'Experience high-level bilateral networking, cultural symphonies in the Grand Auditorium, and sovereign delegate hospitality.',
  },
  aimf: {
    title: 'Atal Innovation Mission Forum (AIMF) | Bharat Connect 2026',
    desc: 'Complimentary startup hub and bilateral innovation forum across India & 22 Arab nations at Bharat Connect 2026.',
  },
  'aimf-register': {
    title: 'AIMF Startup Registration | Bharat Connect 2026',
    desc: 'Complimentary startup registration for the Atal Innovation Mission Forum (AIMF) at Bharat Connect 2026, Yashobhoomi, New Delhi.',
  },
  dpiit: {
    title: 'Collaboration with DPIIT Startup Program | Bharat Connect 2026',
    desc: 'Complimentary hub and bilateral innovation accreditation for startups and businesses under Collaboration with DPIIT Startup Program at Bharat Connect 2026.',
  },
  'dpiit-register': {
    title: 'DPIIT Startup Program Collaboration Registration | Bharat Connect 2026',
    desc: 'Register your startup or business under Collaboration with DPIIT Startup Program at Bharat Connect 2026, Yashobhoomi, New Delhi.',
  },
  startup: {
    title: 'Startup Showcase Application | Bharat Connect 2026',
    desc: 'Apply to showcase your startup and pitch to top Indian & Arab VCs, family offices, and sovereign wealth funds.',
  },
  startups: {
    title: 'Startups Directory & Innovator Showcase | Bharat Connect 2026',
    desc: 'Browse accredited startups across deeptech, fintech, sustainability, and healthcare exhibiting at Bharat Connect 2026.',
  },
  collaborate: {
    title: 'Bilateral Collaboration & Strategic MoUs | Bharat Connect 2026',
    desc: 'Submit proposals for cross-border joint ventures, institutional partnerships, and bilateral investment MoUs.',
  },
  register: {
    title: 'Delegate Registration & Passes | Bharat Connect 2026',
    desc: 'Register for accredited corporate delegate, exhibitor, and VIP passes for the Bharat-Arab Business Conclave 2026.',
  },
  advisory: {
    title: 'Advisory & Expert Panel | Bharat Connect 2026',
    desc: 'Meet the distinguished policymakers, diplomats, and industry leaders shaping the Bharat Connect 2026 agenda.',
  },
  investor: {
    title: 'Investor & Sovereign Wealth Panel | Bharat Connect 2026',
    desc: 'Engage with top sovereign wealth fund directors, institutional investors, and family office principals.',
  },
  'startup-panel': {
    title: 'Startup & Innovation Panel | Bharat Connect 2026',
    desc: 'Venture capitalists and ecosystem builders evaluating frontier startups at Bharat Connect 2026.',
  },
  partners: {
    title: 'Strategic Partners & Chambers | Bharat Connect 2026',
    desc: 'Institutional partner chambers, trade councils, and industry confederations supporting the conclave.',
  },
  query: {
    title: 'Secretariat Helpdesk & Inquiry Desk | Bharat Connect 2026',
    desc: 'Submit queries regarding delegate passes, exhibition stalls, protocol, and travel to the conclave secretariat.',
  },
  login: {
    title: 'Delegate Portal Login | Bharat Connect 2026',
    desc: 'Sign in to access your accredited delegate passes, registration references, and personalized conclave schedule.',
  },
  admin: {
    title: 'Secretariat Operations Dashboard | Bharat Connect 2026',
    desc: 'Administrative portal for the Bharat Connect Secretariat.',
  },
};
import QueryConciergeModal from './components/QueryConciergeModal';
import InstagramPopup from './components/InstagramPopup';
import AuthModal from './auth/AuthModal';
import PostAuthTermsModal from './components/PostAuthTermsModal';
import { useAuth } from './auth/AuthContext';
import TermsConsentModal from './components/TermsConsentModal';
import { hasAccepted } from './data/terms';

export default function App({ initialPage }) {
  // Sync with URL clean path (/schedule, /register) or hash (#schedule) for backward compatibility
  const getInitialPage = () => {
    if (initialPage && VALID_PAGES.includes(initialPage)) return initialPage;
    if (typeof window === 'undefined') return 'home';
    const path = window.location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
    if (path && VALID_PAGES.includes(path)) return path;
    const hash = window.location.hash.replace('#', '').toLowerCase();
    if (hash && VALID_PAGES.includes(hash)) return hash;
    return 'home';
  };

  const [activePage, setActivePage] = useState(getInitialPage);
  const [selectedStallTier, setSelectedStallTier] = useState(null);
  const [introActive, setIntroActive] = useState(() => {
    if (initialPage) return false;
    try {
      if (typeof window === 'undefined') return false;
      if (new URLSearchParams(window.location.search).has('no-intro')) return false;
      return true;
    } catch {
      return false;
    }
  });
  const [termsAgreedNonce, setTermsAgreedNonce] = useState(0);

  useEffect(() => {
    const handleTermsChange = () => {
      setTermsAgreedNonce((n) => n + 1);
    };
    window.addEventListener('babc-terms-change', handleTermsChange);
    return () => window.removeEventListener('babc-terms-change', handleTermsChange);
  }, []);

  // Listen to popstate (back/forward) and legacy hashchange events
  useEffect(() => {
    const handleLocationChange = () => {
      const path = window.location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase();
      if (path && VALID_PAGES.includes(path)) {
        setActivePage(path);
        return;
      }
      const hash = window.location.hash.replace('#', '').toLowerCase();
      if (hash && VALID_PAGES.includes(hash)) {
        setActivePage(hash);
        // Normalize hash to clean path
        window.history.replaceState(null, '', `/${hash}`);
        return;
      }
      setActivePage('home');
    };

    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  // Sync document title, meta description, canonical, and social cards on active page change
  useEffect(() => {
    const seo = PAGE_SEO[activePage] || PAGE_SEO.home;
    document.title = seo.title;
    const pageUrl = activePage === 'home' ? 'https://www.bharatconnect.live/' : `https://www.bharatconnect.live/${activePage}`;

    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) {
      canonical.setAttribute('href', pageUrl);
    }
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', seo.desc);
    }
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) {
      ogTitle.setAttribute('content', seo.title);
    }
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) {
      ogDesc.setAttribute('content', seo.desc);
    }
    const ogUrl = document.querySelector('meta[property="og:url"]');
    if (ogUrl) {
      ogUrl.setAttribute('content', pageUrl);
    }
    const twTitle = document.querySelector('meta[name="twitter:title"]');
    if (twTitle) {
      twTitle.setAttribute('content', seo.title);
    }
    const twDesc = document.querySelector('meta[name="twitter:description"]');
    if (twDesc) {
      twDesc.setAttribute('content', seo.desc);
    }
    const twUrl = document.querySelector('meta[name="twitter:url"]');
    if (twUrl) {
      twUrl.setAttribute('content', pageUrl);
    }
  }, [activePage]);

  const handleNavigate = (pageId) => {
    setActivePage(pageId);
    const targetPath = pageId === 'home' ? '/' : `/${pageId}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const { user, openAuth } = useAuth();

  // Registering needs an account: signed-out visitors get the sign in / sign up window first,
  // then carry on to where they were going
  const AUTH_REASONS = {
    startup: 'Sign in or sign up to register your startup',
    register: 'Sign in or sign up to register for the event',
    collaborate: 'Sign in or sign up to submit a collaboration request',
    'aimf-register': 'Sign in or sign up to apply for AIMF accreditation',
    'dpiit-register': 'Sign in or sign up to register under Collaboration with DPIIT Startup Program',
  };

  const navigate = (pageId) => {
    if (!user && AUTH_REASONS[pageId]) {
      openAuth({ reason: AUTH_REASONS[pageId], then: () => handleNavigate(pageId) });
    } else {
      handleNavigate(pageId);
    }
  };

  // "Register" buttons across the site lead to event registration
  const handleOpenRegister = () => navigate('register');

  const handleSelectTierFromExhibition = (tierId) => {
    setSelectedStallTier(tierId);
    navigate('register');
  };

  return (
    <div className="min-h-screen bg-surface-1 text-fg flex flex-col font-sans">
      {/* Opening Teaser / Launch Film Splash on Site Load */}
      {introActive && <IntroSplash onDone={() => setIntroActive(false)} />}
      
      {/* Navigation */}
      <Navbar
        activePage={activePage}
        onNavigate={navigate}
        onOpenRegister={handleOpenRegister}
      />

      {/* Main Multi-Page Route View */}
      <main className="flex-1 w-full">
        {activePage === 'home' && (
          <HomePage
            onNavigate={navigate}
            onOpenRegister={handleOpenRegister}
          />
        )}

        {activePage === 'schedule' && (
          <SchedulePage
            onNavigate={navigate}
            onOpenRegister={handleOpenRegister}
          />
        )}

        {activePage === 'exhibition' && (
          <ExhibitionPage
            onNavigate={navigate}
            onOpenRegister={handleOpenRegister}
            onSelectTier={handleSelectTierFromExhibition}
          />
        )}

        {activePage === 'experience' && (
          <ExperiencePage
            onNavigate={navigate}
            onOpenRegister={handleOpenRegister}
          />
        )}

        {activePage === 'startup' && <StartupPage onNavigate={navigate} />}

        {activePage === 'startups' && <StartupsPage onNavigate={navigate} />}

        {activePage === 'aimf' && (
          <AimfPage
            onNavigate={navigate}
            onOpenRegister={handleOpenRegister}
          />
        )}

        {activePage === 'aimf-register' && (
          <AimfRegistrationPage
            onNavigate={navigate}
            onOpenRegister={handleOpenRegister}
          />
        )}

        {activePage === 'dpiit' && (
          <AimfPage
            onNavigate={navigate}
            onOpenRegister={handleOpenRegister}
            variant="dpiit"
          />
        )}

        {activePage === 'dpiit-register' && (
          <AimfRegistrationPage
            onNavigate={navigate}
            onOpenRegister={handleOpenRegister}
            variant="dpiit"
          />
        )}

        {activePage === 'login' && (
          <LoginPage
            onNavigate={navigate}
          />
        )}

        {activePage === 'collaborate' && <CollaborationPage onNavigate={navigate} />}

        {activePage === 'register' && (
          <RegistrationPage
            defaultRole={selectedStallTier ? 'Exhibitor Representative' : 'Corporate Delegate'}
          />
        )}

        {PANEL_IDS.includes(activePage) && (
          <PanelsPage panelId={activePage} onNavigate={navigate} />
        )}

        {activePage === 'query' && (
          <QueryPage
            onNavigate={navigate}
            onOpenRegister={handleOpenRegister}
          />
        )}

        {activePage === 'admin' && (
          <div className="pt-20">
            <AdminApp />
          </div>
        )}
      </main>

      {/* Footer */}
      {activePage !== 'admin' && (
        <Footer
          onNavigate={navigate}
          onOpenRegister={handleOpenRegister}
        />
      )}

      {/* Page-Specific Terms and Conditions Consent Modal */}
      <TermsConsentModal
        key={activePage}
        portalId={activePage}
        isOpen={TERMS_PORTAL_PAGES.includes(activePage) && !hasAccepted(activePage)}
        onAgree={() => setTermsAgreedNonce((n) => n + 1)}
        onNavigate={handleNavigate}
      />

      {/* Sign in / sign up */}
      <AuthModal />

      {/* Post-Authentication Terms and Conditions Consent Prompt */}
      <PostAuthTermsModal />

      {/* Global Query Desk Floating Concierge */}
      <QueryConciergeModal onNavigate={navigate} />

      {/* Instagram button and follow card (waits until the opening teaser has finished) */}
      {!introActive && <InstagramPopup />}

    </div>
  );
}
