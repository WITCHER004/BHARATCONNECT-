/*
  Bharat Connect AIMF (Atal Innovation Multilateral Forum) Registration.
  Exact mirror of the Startup Showcase registration form (Bharat Mahotsav Festivals LLP),
  offered on a complimentary (₹0 / free) basis without a payment step.
*/

export { TERMS_PDF as TERMS_URL } from './registrationTerms';

export const ORGANISER = {
  name: 'Bharat Mahotsav Festivals LLP',
  email: 'info@bharatconnect.live',
  phone: '+91 92174 00624',
  phoneHref: 'tel:+919217400624',
  website: 'bharatmahotsavfestivals.com',
  websiteHref: 'https://bharatmahotsavfestivals.com',
};

export const EVENT = {
  title: 'Atal Innovation Multilateral Forum (AIMF): Scale your innovation globally at the Bharat Arab Business Conclave',
  byline: 'Bharat Connect x IACCIA, an initiative of Bharat Mahotsav Festivals LLP',
  venue: 'Yashobhoomi, Dwarka, New Delhi',
  dates: '18 and 19 December 2026',
  pavilion: 'AIMF Pavilion',
  admission: 'Complimentary (₹0)',
};

export const DOCUMENTS = [
  { title: 'Entity details', text: 'Name and type of registered business entity' },
  { title: 'PAN details', text: 'PAN of the entity or proprietor, as applicable' },
  { title: 'Startup profile', text: 'A brief description of your startup, its offerings and key differentiators' },
  { title: 'Registration fee', text: 'Complimentary (₹0) — no payment required for AIMF registration' },
];

export const DESIGNATIONS = ['Founder', 'Co-founder', 'CEO', 'Authorised Representative'];

export const ENTITY_TYPES = [
  'Private Limited Company',
  'Limited Liability Partnership (LLP)',
  'One Person Company',
  'Partnership Firm',
  'Sole Proprietorship',
  'Other',
];

// value and label match Startup registration sectors
export const SECTORS = [
  { value: 'AgriTech : Agriculture, Animal Husbandry, Food processing', label: 'AgriTech', hint: 'Agriculture, animal husbandry, food processing' },
  { value: 'FinTech: includes InsurTech, financial literacy, digital lending', label: 'FinTech', hint: 'InsurTech, financial literacy, digital lending' },
  { value: 'HealthTech: Health and Wellness, MedTech, diagnostics', label: 'HealthTech', hint: 'Health and wellness, MedTech, diagnostics' },
  { value: 'EdTech: education and skill development', label: 'EdTech', hint: 'Education and skill development' },
  { value: 'Enterprise Tech and SaaS: B2B software, enterprise applications', label: 'Enterprise tech and SaaS', hint: 'B2B software, enterprise applications' },
  { value: 'Deep Tech: AI/ML, IoT, Robotics, Blockchain', label: 'Deep tech', hint: 'AI/ML, IoT, robotics, blockchain' },
  { value: 'Industry 4.0 and Manufacturing: advanced and smart manufacturing', label: 'Industry 4.0 and manufacturing', hint: 'Advanced and smart manufacturing' },
  { value: 'CleanTech and Renewable Energy: energy, environment, sustainability', label: 'CleanTech and renewable energy', hint: 'Energy, environment, sustainability' },
  { value: 'Consumer, Retail and E-commerce', label: 'Consumer, retail and e-commerce' },
  { value: 'Textiles, Fashion and Craft-Tech', label: 'Textiles, fashion and craft-tech' },
  { value: 'Travel, Transport and Logistics', label: 'Travel, transport and logistics' },
  { value: 'Media and Entertainment', label: 'Media and entertainment' },
  { value: 'Space and Defence Tech: Drone Technology, UAVs, aerial logistics, precision agriculture, surveillance and mapping applications', label: 'Space and defence tech', hint: 'Drones, UAVs, aerial logistics, precision agriculture, surveillance and mapping' },
  { value: 'Security, Risk Management and Enterprise Solutions', label: 'Security, risk management and enterprise solutions' },
];

export const STAGES = ['Idea', 'Prototype', 'MVP', 'Early revenue', 'Growth', 'Scale-up'];
export const DPIIT_STATUS = ['Recognised', 'Applied', 'Not applied'];
export const HEARD_FROM = ['Email', 'Social media', 'WhatsApp', 'Referral', 'Event or exhibition', 'Other'];

export const TERMS_TEXT =
  'I have read and agree to the Registration Terms and Conditions of Bharat Mahotsav Festivals LLP. I understand that AIMF registration is complimentary (₹0), that the Registration is valid for two years or five Events, whichever is earlier, and that participation in each Event is subject to separate Event Terms.';
export const DECLARATION_AUTHORITY =
  'I confirm that I am authorised to submit this registration on behalf of the startup, and that all information and documents provided are true, accurate and complete. I understand that false or misleading information may lead to rejection or cancellation of the registration.';
export const DECLARATION_DATA =
  'I consent to Bharat Mahotsav Festivals LLP using the information in this form for registration, verification, communication and management of events, and sharing it with event partners and investors where necessary for those purposes, in accordance with the Terms and Conditions and applicable Indian law. I agree to receive communications about events by email, telephone and WhatsApp.';

export const VALIDATION = {
  email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
  phone: /^[+]?[0-9 -]{10,16}$/,
  pan: /^[A-Za-z]{5}[0-9]{4}[A-Za-z]$/,
  gstin: /^[0-9]{2}[A-Za-z]{5}[0-9]{4}[A-Za-z][1-9A-Za-z][Zz][0-9A-Za-z]$/,
  url: /^https:\/\/\S+\.\S+/,
  descriptionMaxChars: 800,
  descriptionWords: [50, 100],
};
