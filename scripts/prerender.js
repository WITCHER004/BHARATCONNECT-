import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const ssrBundlePath = path.join(rootDir, 'dist-ssr', 'entry-server.js');

const PAGE_SEO = {
  home: {
    title: 'Bharat Connect 2026 | Bharat-Arab Business Conclave | IACCIA',
    desc: 'Bharat-Arab Business Conclave 2026 by IACCIA. Advancing bilateral trade & investment across India & 22 Arab nations. Dec 18-19, 2026, Yashobhoomi, New Delhi.',
    canonical: 'https://www.bharatconnect.live/',
  },
  schedule: {
    title: 'Programme & Schedule | Bharat Connect 2026',
    desc: 'Explore the full two-day conclave programme: ministerial plenaries, CEPA bilateral trade roundtables, and VIP deal-making suites.',
    canonical: 'https://www.bharatconnect.live/schedule',
  },
  exhibition: {
    title: 'Exhibition & Pavilions Floorplan | Bharat Connect 2026',
    desc: 'Interactive floorplan of Palash Hall, Yashobhoomi. Book country pavilions, state stalls, and sovereign investment booths.',
    canonical: 'https://www.bharatconnect.live/exhibition',
  },
  experience: {
    title: 'Conclave Experience & Cultural Gala | Bharat Connect 2026',
    desc: 'Experience high-level bilateral networking, cultural symphonies in the Grand Auditorium, and sovereign delegate hospitality.',
    canonical: 'https://www.bharatconnect.live/experience',
  },
  aimf: {
    title: 'Atal Innovation Mission Forum (AIMF) | Bharat Connect 2026',
    desc: 'Complimentary startup hub and bilateral innovation forum across India & 22 Arab nations at Bharat Connect 2026.',
    canonical: 'https://www.bharatconnect.live/aimf',
  },
  'aimf-register': {
    title: 'AIMF Startup Registration | Bharat Connect 2026',
    desc: 'Complimentary startup registration for the Atal Innovation Mission Forum (AIMF) at Bharat Connect 2026, Yashobhoomi, New Delhi.',
    canonical: 'https://www.bharatconnect.live/aimf-register',
  },
  dpiit: {
    title: 'Collaboration with DPIIT Startup Program | Bharat Connect 2026',
    desc: 'Complimentary hub and bilateral innovation accreditation for startups and businesses under Collaboration with DPIIT Startup Program at Bharat Connect 2026.',
    canonical: 'https://www.bharatconnect.live/dpiit',
  },
  'dpiit-register': {
    title: 'DPIIT Startup Program Collaboration Registration | Bharat Connect 2026',
    desc: 'Register your startup or business under Collaboration with DPIIT Startup Program at Bharat Connect 2026, Yashobhoomi, New Delhi.',
    canonical: 'https://www.bharatconnect.live/dpiit-register',
  },
  startup: {
    title: 'Startup Showcase Application | Bharat Connect 2026',
    desc: 'Apply to showcase your startup and pitch to top Indian & Arab VCs, family offices, and sovereign wealth funds.',
    canonical: 'https://www.bharatconnect.live/startup',
  },
  startups: {
    title: 'Startups Directory & Innovator Showcase | Bharat Connect 2026',
    desc: 'Browse accredited startups across deeptech, fintech, sustainability, and healthcare exhibiting at Bharat Connect 2026.',
    canonical: 'https://www.bharatconnect.live/startups',
  },
  collaborate: {
    title: 'Bilateral Collaboration & Strategic MoUs | Bharat Connect 2026',
    desc: 'Submit proposals for cross-border joint ventures, institutional partnerships, and bilateral investment MoUs.',
    canonical: 'https://www.bharatconnect.live/collaborate',
  },
  register: {
    title: 'Delegate Registration & Passes | Bharat Connect 2026',
    desc: 'Register for accredited corporate delegate, exhibitor, and VIP passes for the Bharat-Arab Business Conclave 2026.',
    canonical: 'https://www.bharatconnect.live/register',
  },
  advisory: {
    title: 'Advisory & Expert Panel | Bharat Connect 2026',
    desc: 'Meet the distinguished policymakers, diplomats, and industry leaders shaping the Bharat Connect 2026 agenda.',
    canonical: 'https://www.bharatconnect.live/advisory',
  },
  investor: {
    title: 'Investor & Sovereign Wealth Panel | Bharat Connect 2026',
    desc: 'Engage with top sovereign wealth fund directors, institutional investors, and family office principals.',
    canonical: 'https://www.bharatconnect.live/investor',
  },
  'startup-panel': {
    title: 'Startup & Innovation Panel | Bharat Connect 2026',
    desc: 'Venture capitalists and ecosystem builders evaluating frontier startups at Bharat Connect 2026.',
    canonical: 'https://www.bharatconnect.live/startup-panel',
  },
  partners: {
    title: 'Strategic Partners & Chambers | Bharat Connect 2026',
    desc: 'Institutional partner chambers, trade councils, and industry confederations supporting the conclave.',
    canonical: 'https://www.bharatconnect.live/partners',
  },
  query: {
    title: 'Secretariat Helpdesk & Inquiry Desk | Bharat Connect 2026',
    desc: 'Submit queries regarding delegate passes, exhibition stalls, protocol, and travel to the conclave secretariat.',
    canonical: 'https://www.bharatconnect.live/query',
  },
  login: {
    title: 'Delegate Portal Login | Bharat Connect 2026',
    desc: 'Sign in to access your accredited delegate passes, registration references, and personalized conclave schedule.',
    canonical: 'https://www.bharatconnect.live/login',
  },
};

const ROUTES = Object.keys(PAGE_SEO);

async function prerender() {
  console.log('🚀 Starting Phase 3 Architectural Pre-rendering...');
  
  if (!fs.existsSync(distDir)) {
    throw new Error('dist directory does not exist. Run "vite build" first.');
  }

  const templatePath = path.join(distDir, 'index.html');
  const templateHtml = fs.readFileSync(templatePath, 'utf-8');

  // Load compiled SSR render function
  const { render } = await import(`file://${ssrBundlePath}`);

  let generatedCount = 0;

  for (const route of ROUTES) {
    const seo = PAGE_SEO[route];
    console.log(`  [prerender] Pre-rendering route: /${route === 'home' ? '' : route}`);

    let renderedContent = '';
    try {
      renderedContent = render(route);
    } catch (err) {
      console.warn(`    ⚠️ Warning: Failed to render route /${route}:`, err.message);
      continue;
    }

    // Clone the template HTML and replace metadata and root container
    let pageHtml = templateHtml;

    // 1. Replace title
    pageHtml = pageHtml.replace(/<title>[\s\S]*?<\/title>/i, `<title>${seo.title}</title>`);

    // 2. Replace meta description
    pageHtml = pageHtml.replace(
      /<meta\s+name=["']description["']\s+content=["'][\s\S]*?["']\s*\/?>/i,
      `<meta name="description" content="${seo.desc}" />`
    );

    // 3. Replace canonical
    pageHtml = pageHtml.replace(
      /<link\s+rel=["']canonical["']\s+href=["'][\s\S]*?["']\s*\/?>/i,
      `<link rel="canonical" href="${seo.canonical}" />`
    );

    // 4. Replace OpenGraph title, description, url
    pageHtml = pageHtml.replace(
      /<meta\s+property=["']og:title["']\s+content=["'][\s\S]*?["']\s*\/?>/i,
      `<meta property="og:title" content="${seo.title}" />`
    );
    pageHtml = pageHtml.replace(
      /<meta\s+property=["']og:description["']\s+content=["'][\s\S]*?["']\s*\/?>/i,
      `<meta property="og:description" content="${seo.desc}" />`
    );
    pageHtml = pageHtml.replace(
      /<meta\s+property=["']og:url["']\s+content=["'][\s\S]*?["']\s*\/?>/i,
      `<meta property="og:url" content="${seo.canonical}" />`
    );

    // 5. Replace Twitter title, description, url
    pageHtml = pageHtml.replace(
      /<meta\s+name=["']twitter:title["']\s+content=["'][\s\S]*?["']\s*\/?>/i,
      `<meta name="twitter:title" content="${seo.title}" />`
    );
    pageHtml = pageHtml.replace(
      /<meta\s+name=["']twitter:description["']\s+content=["'][\s\S]*?["']\s*\/?>/i,
      `<meta name="twitter:description" content="${seo.desc}" />`
    );
    pageHtml = pageHtml.replace(
      /<meta\s+name=["']twitter:url["']\s+content=["'][\s\S]*?["']\s*\/?>/i,
      `<meta name="twitter:url" content="${seo.canonical}" />`
    );

    // 6. Inject pre-rendered body inside #root
    // Replace <div id="root">[\s\S]*?</div> (including fallback) with pre-rendered HTML
    pageHtml = pageHtml.replace(
      /<div id="root">[\s\S]*?<\/div>/i,
      `<div id="root">${renderedContent}</div>`
    );

    // Write pre-rendered file to target directory
    let targetFile;
    if (route === 'home') {
      targetFile = path.join(distDir, 'index.html');
    } else {
      const routeDir = path.join(distDir, route);
      if (!fs.existsSync(routeDir)) {
        fs.mkdirSync(routeDir, { recursive: true });
      }
      targetFile = path.join(routeDir, 'index.html');
    }

    fs.writeFileSync(targetFile, pageHtml, 'utf-8');
    generatedCount++;
  }

  // Clean up dist-ssr directory
  const ssrDir = path.join(rootDir, 'dist-ssr');
  if (fs.existsSync(ssrDir)) {
    fs.rmSync(ssrDir, { recursive: true, force: true });
  }

  console.log(`✨ Architectural Pre-rendering completed! Successfully generated ${generatedCount} static pages.`);
}

prerender().catch((err) => {
  console.error('❌ Pre-rendering failed:', err);
  process.exit(1);
});
