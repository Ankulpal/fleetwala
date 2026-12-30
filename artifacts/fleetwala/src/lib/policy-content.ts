export type PolicyLang = 'en' | 'hi';

export interface PolicySection {
  heading: string;
  body?: string[];
  bullets?: string[];
  callout?: string;
}

export interface PolicyDocument {
  slug: string;
  title: string;
  shortTitle: string;
  version: string;
  effectiveDate: string;
  summary: string;
  sections: PolicySection[];
}

export const POLICY_VERSION = '1.1';
export const POLICY_EFFECTIVE_DATE = '30 December 2026';
export const POLICY_EFFECTIVE_DATE_HI = '30 दिसंबर 2026';
export const PLATFORM_OPERATOR = 'FleetWala (Founder: Ankul Pal, India)';
export const PLATFORM_SUPPORT_URL = 'https://fleetwala.app/support';
export const PLATFORM_SUPPORT_EMAIL = 'ankulpal983@gmail.com';

export const REFUND_TEXT_EN =
  'FleetWala does not currently charge candidates or employers to use the platform. There are no paid plans, application fees or job-posting charges during this free launch. If someone requests a payment in FleetWala’s name, please report it through Help & Support. If you believe you were charged by FleetWala in error, contact our verified support channel with the transaction reference. Never share an OTP or PIN. We will investigate and handle any confirmed charge under applicable law.';

export const REFUND_TEXT_HI =
  'FleetWala इस समय उम्मीदवारों या नियोक्ताओं से प्लेटफ़ॉर्म उपयोग करने का कोई शुल्क नहीं लेता है। इस मुफ़्त लॉन्च के दौरान कोई पेड प्लान, आवेदन शुल्क या जॉब पोस्टिंग चार्ज नहीं है। यदि कोई व्यक्ति FleetWala के नाम पर पैसे मांगता है, तो कृपया सहायता एवं समर्थन (Help & Support) के माध्यम से तुरंत रिपोर्ट करें। यदि आपको लगता है कि FleetWala द्वारा गलती से कोई शुल्क लिया गया है, तो ट्रांज़ैक्शन रेफ़रेंस के साथ हमारे सत्यापित सपोर्ट चैनल से संपर्क करें। कभी भी किसी के साथ OTP या PIN साझा न करें। हम लागू कानून के अनुसार किसी भी पुष्टि किए गए शुल्क की जांच और समाधान करेंगे।';

export const PUBLIC_POLICY_LINKS = [
  { href: '/privacy', en: 'Privacy Policy', hi: 'गोपनीयता नीति' },
  { href: '/terms', en: 'Terms of Service', hi: 'नियम और शर्तें' },
  { href: '/refund-policy', en: 'Refund Policy', hi: 'रिफंड नीति' },
  { href: '/delete-account', en: 'Delete Account', hi: 'खाता हटाएं' },
  { href: '/support', en: 'Help & Support', hi: 'सहायता और समर्थन' },
  { href: '/community-guidelines', en: 'Community Guidelines', hi: 'कम्युनिटी गाइडलाइन्स' },
] as const;

export const POLICY_DOCS: Record<
  'privacy' | 'terms' | 'refund' | 'delete' | 'community',
  Record<PolicyLang, PolicyDocument>
> = {
  privacy: {
    en: {
      slug: '/privacy',
      title: 'Privacy Policy',
      shortTitle: 'Privacy',
      version: POLICY_VERSION,
      effectiveDate: POLICY_EFFECTIVE_DATE,
      summary:
        'How FleetWala collects, uses, protects, and deletes personal data for job seekers and employers in India.',
      sections: [
        {
          heading: '1. Who Operates FleetWala',
          body: [
            `FleetWala is operated in India by ${PLATFORM_OPERATOR}. This policy applies to the FleetWala Android job-seeker app (com.fleetwala.seeker) and the FleetWala Employer and Admin web portals at fleetwala.app.`,
            'Note on business details: FleetWala is currently operating as an early-stage free pilot. Updated corporate registration and physical grievance office details will be published here once finalized prior to full commercial launch.',
          ],
        },
        {
          heading: '2. Information We Collect',
          bullets: [
            'Account & Sign-in Details: Verified +91 Indian mobile number (via SMS OTP when enabled), email address, or Google OAuth identity (name and email). Passwords are stored securely through Supabase Auth.',
            'Job Seeker Profile: Full name, selected city and locality, experience band, education, preferred job categories, shift preference, expected monthly salary, vehicle ownership, driving licence status (Yes/No), joining availability, skills, and optional resume (PDF, DOC, or DOCX up to 5 MB).',
            'Employer & Company Details: Contact name, verified mobile number, official email, company name, business category, company size, hiring locations, description, and verification status.',
            'Messages, Applications & Safety Records: Job applications, interview schedules and responses, employer-candidate chat messages, job/chat reports, blocked conversations, and support tickets.',
            'Location (Voluntary): You can choose your city and locality manually at any time. FleetWala does not track continuous GPS location in the background.',
            'Notification & Technical Preferences: Language preference (English/Hindi), onboarding state, saved location, and basic server security logs (IP rate limits and error status codes without logging OTP values or passwords).',
          ],
        },
        {
          heading: '3. Data We Do Not Collect',
          body: [
            'FleetWala does not ask job seekers to upload Aadhaar cards, PAN cards, bank details, debit/credit cards, or UPI PINs. Never share an OTP, PIN, or original identity document with anyone claiming to represent FleetWala or an employer.',
          ],
        },
        {
          heading: '4. How We Use Your Data & Recruiter Visibility',
          bullets: [
            'To verify accounts, prevent spam and fraudulent listings, and enforce mandatory mobile verification for employers.',
            'To match job seekers with approved delivery, warehouse, driver, and hub jobs and process applications, interviews, and messages.',
            'Phone numbers are never displayed publicly. Candidates are shown to employers with anonymized identifiers until a hiring conversation moves forward.',
            'Resume files are stored in a private storage bucket (worker-private-documents). Only the candidate, authorized administrators, and active members of employers to whom the candidate has applied can generate short-lived signed links.',
            'Profile discoverability for employer search is controlled by your account toggle and can be turned off at any time.',
          ],
        },
        {
          heading: '5. Service Providers & Storage',
          bullets: [
            'Supabase (PostgreSQL, Auth, Private File Storage) stores user accounts, profiles, jobs, applications, messages, notifications, and uploaded resumes.',
            'Render hosts the FleetWala API server (health checks, billing-disabled guard, and SMS OTP webhook routing).',
            'ConnectOTP / SMS Gateway processes one-time verification codes strictly when live SMS OTP is enabled (OTP values are never logged).',
            'Google OAuth processes optional Google sign-in under Google’s privacy policy.',
            'Payments are disabled (PAYMENTS_ENABLED=false); no payment gateway receives customer billing data during this launch.',
          ],
        },
        {
          heading: '6. Retention, Backups & Account Deletion',
          body: [
            'Active account data is retained while your account remains open. When you request deletion (in-app under Profile → Help & Legal or at fleetwala.app/delete-account), we anonymize your worker profile, withdraw open applications, remove saved jobs and resume records, and queue complete authentication erasure within 30 days.',
            'Encrypted database backups and legally required security/audit logs may persist briefly until routine rotation expires. You may also request access, correction, or withdrawal of consent at any time via Help & Support.',
          ],
        },
        {
          heading: '7. Children’s Privacy & Your Rights',
          body: [
            'FleetWala is intended for individuals legally eligible to work in India (18+ years). Under India’s Digital Personal Data Protection Act, 2023 (DPDP Act), you have the right to access, correct, update, withdraw consent, raise a grievance, and request erasure of your personal data.',
          ],
        },
        {
          heading: '8. Contact & Grievances',
          body: [
            'To exercise your privacy rights or report a concern, submit a tracked request through fleetwala.app/support, inside the app under Profile → Help & Support, or email ankulpal983@gmail.com. We acknowledge requests promptly and aim to resolve grievances within 30 days.',
          ],
        },
      ],
    },
    hi: {
      slug: '/privacy',
      title: 'गोपनीयता नीति (Privacy Policy)',
      shortTitle: 'गोपनीयता',
      version: POLICY_VERSION,
      effectiveDate: POLICY_EFFECTIVE_DATE_HI,
      summary:
        'भारत में नौकरी चाहने वालों और नियोक्ताओं के व्यक्तिगत डेटा को FleetWala कैसे एकत्र, उपयोग, सुरक्षित और हटाता है।',
      sections: [
        {
          heading: '1. FleetWala का संचालन',
          body: [
            `FleetWala का संचालन भारत में ${PLATFORM_OPERATOR} द्वारा किया जाता है। यह नीति FleetWala Android जॉब सीकर ऐप (com.fleetwala.seeker) और fleetwala.app पर नियोक्ता एवं एडमिन वेब पोर्टल पर लागू होती है।`,
            'नोट: FleetWala वर्तमान में एक प्रारंभिक मुफ़्त पायलट चरण में है। पूर्ण व्यावसायिक लॉन्च से पहले अंतिम कंपनी पंजीकरण और शिकायत कार्यालय का विवरण यहाँ अपडेट किया जाएगा।',
          ],
        },
        {
          heading: '2. हम कौन-सी जानकारी लेते हैं',
          bullets: [
            'खाता और साइन-इन विवरण: सत्यापित +91 भारतीय मोबाइल नंबर (जब SMS OTP चालू हो), ईमेल पता, या Google साइन-इन जानकारी (नाम और ईमेल)। पासवर्ड Supabase Auth द्वारा सुरक्षित रूप से रखे जाते हैं।',
            'उम्मीदवार प्रोफ़ाइल: पूरा नाम, शहर और इलाका, अनुभव, शिक्षा, पसंदीदा जॉब श्रेणी, शिफ्ट, अपेक्षित सैलरी, वाहन उपलब्धता, ड्राइविंग लाइसेंस (हाँ/नहीं), जुड़ने की उपलब्धता, कौशल, और वैकल्पिक रिज़्यूमे (PDF, DOC, या DOCX, अधिकतम 5 MB)।',
            'कंपनी विवरण: संपर्क नाम, सत्यापित मोबाइल नंबर, आधिकारिक ईमेल, कंपनी का नाम, श्रेणी, आकार, हायरिंग शहर, विवरण और सत्यापन स्थिति।',
            'संदेश, आवेदन और सुरक्षा रिकॉर्ड: जॉब आवेदन, इंटरव्यू समय, चैट संदेश, संदिग्ध जॉब/चैट रिपोर्ट, ब्लॉक सूची और सपोर्ट टिकट।',
            'लोकेशन (स्वैच्छिक): आप किसी भी समय अपना शहर और इलाका मैन्युअल रूप से चुन सकते हैं। FleetWala बैकग्राउंड में लगातार GPS ट्रैक नहीं करता।',
            'तकनीकी सेटिंग्स: भाषा (हिन्दी/English), ऑनबोर्डिंग स्थिति, चुना गया शहर और सुरक्षा लॉग (OTP या पासवर्ड कभी लॉग नहीं किए जाते)।',
          ],
        },
        {
          heading: '3. हम कौन-सा डेटा नहीं मांगते',
          body: [
            'FleetWala उम्मीदवारों से आधार कार्ड, पैन कार्ड, बैंक खाता विवरण, डेबिट/क्रेडिट कार्ड या UPI PIN कभी नहीं मांगता। किसी को भी OTP, PIN या मूल दस्तावेज़ न दें।',
          ],
        },
        {
          heading: '4. डेटा उपयोग और नियोक्ता दृश्यता',
          bullets: [
            'खाता सत्यापन, स्पैम और फर्जी नौकरियों की रोकथाम तथा नियोक्ता मोबाइल सत्यापन सुनिश्चित करने के लिए।',
            'उम्मीदवारों को स्वीकृत डिलीवरी, वेयरहाउस, ड्राइवर और हब नौकरियों से जोड़ने तथा आवेदन, इंटरव्यू और चैट संचालित करने के लिए।',
            'आपका फ़ोन नंबर कभी सार्वजनिक नहीं दिखाया जाता। आवेदन की जांच के दौरान पहचान सुरक्षित रखी जाती है।',
            'रिज़्यूमे निजी स्टोरेज (worker-private-documents) में रहता है और केवल आप, अधिकृत एडमिन और वे कंपनियां देख सकती हैं जिनमें आपने आवेदन किया है।',
          ],
        },
        {
          heading: '5. सेवा प्रदाता और स्टोरेज',
          bullets: [
            'Supabase (PostgreSQL, Auth, निजी स्टोरेज) खाते, प्रोफ़ाइल, नौकरियां, आवेदन, चैट, नोटिफिकेशन और रिज़्यूमे संग्रहीत करता है।',
            'Render API सर्वर (हेल्थ चेक, पेमेंट ब्लॉक और SMS OTP हुक रूटिंग) होस्ट करता है।',
            'ConnectOTP / SMS गेटवे केवल लाइव SMS OTP चालू होने पर कोड भेजता है (OTP लॉग नहीं होता)।',
            'भुगतान वर्तमान में बंद है (PAYMENTS_ENABLED=false); किसी पेमेंट गेटवे के साथ बिलिंग डेटा साझा नहीं किया जाता।',
          ],
        },
        {
          heading: '6. डेटा संरक्षण और खाता हटाना',
          body: [
            'जब तक आपका खाता सक्रिय है, डेटा सुरक्षित रखा जाता है। ऐप (Profile → Help & Legal) या fleetwala.app/delete-account से खाता हटाने का अनुरोध करने पर आपकी प्रोफ़ाइल को अनाम किया जाता है, रिज़्यूमे रिकॉर्ड हटाए जाते हैं और खुले आवेदन वापस ले लिए जाते हैं। पूर्ण Auth रिकॉर्ड 30 दिनों के भीतर हटाए जाते हैं।',
          ],
        },
        {
          heading: '7. आपके अधिकार और संपर्क',
          body: [
            'FleetWala is 18+ only. Under India’s DPDP Act, 2023 you have rights to access, correct, withdraw consent and erase data. Contact fleetwala.app/support or ankulpal983@gmail.com.',
          ],
        },
      ],
    },
  },
  terms: {
    en: {
      slug: '/terms',
      title: 'Terms of Service',
      shortTitle: 'Terms',
      version: POLICY_VERSION,
      effectiveDate: POLICY_EFFECTIVE_DATE,
      summary:
        'Rules governing job seekers, employers, job listings, safety, and free launch access on FleetWala.',
      sections: [
        {
          heading: '1. Eligibility & Platform Role',
          body: [
            `FleetWala (${PLATFORM_OPERATOR}) is an online hiring marketplace connecting job seekers and logistics employers in India. You must be at least 18 years old and legally able to enter work arrangements in India to use the platform.`,
            'FleetWala is not an employer of record or staffing agency and does not guarantee employment, shift allocation, or minimum earnings. Actual work terms, hours, incentives, and pay are agreed directly between the candidate and the employer.',
          ],
        },
        {
          heading: '2. Zero Fee & Anti-Fraud Rule',
          callout:
            'Applying for jobs and posting jobs during this free launch is 100% free. Employers must NEVER ask candidates for registration fees, security deposits, uniform charges, training fees, OTPs, or original identity documents.',
          body: [
            'Any employer, recruiter, or user found demanding fees or impersonating FleetWala will face immediate listing removal and account suspension.',
          ],
        },
        {
          heading: '3. Employer Responsibilities',
          bullets: [
            'Provide accurate company information and complete mandatory +91 mobile verification before accessing hiring tools.',
            'Submit truthful job descriptions stating genuine salary ranges, incentives, working hours, shifts, location, and vehicle/licence requirements.',
            'All jobs are reviewed by platform moderation before appearing to job seekers. Misleading or duplicate spam listings may be rejected or suspended.',
            'Respect candidate privacy and use resumes and chat solely for genuine hiring communication.',
            'Organization owners are responsible for managing team invitations securely and assigning roles (manager, recruiter, viewer) only to authorized staff.',
          ],
        },
        {
          heading: '4. Job Seeker Responsibilities',
          bullets: [
            'Provide accurate profile, city, vehicle, and licence details and keep applications genuine.',
            'Do not upload malicious files, share offensive messages, or create multiple abusive accounts.',
            'Report suspicious jobs, salary mismatches, or fee demands immediately using the in-app Report tool or fleetwala.app/support.',
          ],
        },
        {
          heading: '5. Moderation, Suspension & Changes',
          body: [
            'FleetWala may review, pause, reject, or suspend accounts or job listings that violate these Terms or Community Guidelines. We may update these Terms from time to time and will post the updated version and effective date on this page and inside the app.',
          ],
        },
        {
          heading: '6. Governing Law & Dispute Contact',
          body: [
            'These Terms are governed by the laws of India. For questions, disputes, or safety reports, submit a request through fleetwala.app/support or email ankulpal983@gmail.com.',
          ],
        },
      ],
    },
    hi: {
      slug: '/terms',
      title: 'नियम और शर्तें (Terms of Service)',
      shortTitle: 'नियम और शर्तें',
      version: POLICY_VERSION,
      effectiveDate: POLICY_EFFECTIVE_DATE_HI,
      summary:
        'FleetWala पर उम्मीदवारों, नियोक्ताओं, जॉब पोस्टिंग, सुरक्षा और मुफ़्त लॉन्च एक्सेस के नियम।',
      sections: [
        {
          heading: '1. पात्रता और प्लेटफ़ॉर्म की भूमिका',
          body: [
            `FleetWala (${PLATFORM_OPERATOR}) भारत में नौकरी चाहने वालों और लॉजिस्टिक्स नियोक्ताओं को जोड़ने वाला ऑनलाइन हायरिंग प्लेटफ़ॉर्म है। इसका उपयोग करने के लिए आपकी आयु कम से कम 18 वर्ष होनी चाहिए।`,
            'FleetWala किसी रोजगार या निश्चित कमाई की गारंटी नहीं देता। कार्य की वास्तविक शर्तें, घंटे, इंसेंटिव और वेतन सीधे उम्मीदवार और नियोक्ता के बीच तय होते हैं।',
          ],
        },
        {
          heading: '2. शून्य शुल्क और धोखाधड़ी-रोधी नियम',
          callout:
            'इस मुफ़्त लॉन्च के दौरान नौकरी खोजना, आवेदन करना और जॉब पोस्ट करना 100% मुफ़्त है। कोई भी कंपनी रजिस्ट्रेशन शुल्क, सिक्योरिटी डिपॉजिट, यूनिफ़ॉर्म शुल्क, OTP या मूल पहचान पत्र नहीं मांग सकती।',
        },
        {
          heading: '3. नियोक्ताओं की जिम्मेदारियां',
          bullets: [
            'सही कंपनी जानकारी दें और हायरिंग टूल उपयोग करने से पहले +91 मोबाइल सत्यापन पूरा करें।',
            'सैलरी रेंज, इंसेंटिव, शिफ्ट, समय, लोकेशन और वाहन आवश्यकता की सच्ची जानकारी लिखें।',
            'सभी नौकरियां उम्मीदवारों को दिखने से पहले एडमिन द्वारा जांची जाती हैं।',
            'रिज़्यूमे और चैट का उपयोग केवल वास्तविक भर्ती संवाद के लिए करें।',
          ],
        },
        {
          heading: '4. उम्मीदवारों की जिम्मेदारियां',
          bullets: [
            'प्रोफ़ाइल, शहर, वाहन और लाइसेंस की सही जानकारी दें।',
            'संदिग्ध जॉब, गलत सैलरी या पैसे की मांग की रिपोर्ट तुरंत ऐप में या fleetwala.app/support पर करें।',
          ],
        },
        {
          heading: '5. मॉडरेशन और बदलाव',
          body: [
            'नियमों के उल्लंघन पर FleetWala किसी भी जॉब या खाते को रोक या निलंबित कर सकता है। नियम अपडेट होने पर नई तिथि और संस्करण यहाँ एवं ऐप में प्रकाशित किया जाएगा।',
          ],
        },
        {
          heading: '6. लागू कानून और संपर्क',
          body: [
            'ये नियम भारत के कानूनों द्वारा शासित होते हैं। किसी भी प्रश्न या शिकायत के लिए fleetwala.app/support पर अनुरोध दर्ज करें या ankulpal983@gmail.com पर ईमेल करें।',
          ],
        },
      ],
    },
  },
  refund: {
    en: {
      slug: '/refund-policy',
      title: 'Refund & Free-Access Policy',
      shortTitle: 'Refund Policy',
      version: POLICY_VERSION,
      effectiveDate: POLICY_EFFECTIVE_DATE,
      summary: 'FleetWala is currently 100% free with zero paid plans, checkout, or charges.',
      sections: [
        {
          heading: 'Free Launch Status',
          callout: REFUND_TEXT_EN,
        },
        {
          heading: 'How to Report a Suspected Charge or Fee Demand',
          bullets: [
            'If someone asks for a joining fee, deposit, or registration payment in FleetWala’s name, do not pay and report it immediately via Help & Support.',
            'Never share an OTP, UPI PIN, ATM PIN, or banking password with anyone.',
            'If you believe you were charged in error, submit a support ticket at fleetwala.app/support or email ankulpal983@gmail.com with the date, amount, and transaction reference ID (do not upload card numbers or PINs).',
          ],
        },
      ],
    },
    hi: {
      slug: '/refund-policy',
      title: 'रिफंड और मुफ़्त एक्सेस नीति',
      shortTitle: 'रिफंड नीति',
      version: POLICY_VERSION,
      effectiveDate: POLICY_EFFECTIVE_DATE_HI,
      summary: 'FleetWala वर्तमान में 100% मुफ़्त है — कोई पेड प्लान या शुल्क नहीं है।',
      sections: [
        {
          heading: 'मुफ़्त लॉन्च स्थिति',
          callout: REFUND_TEXT_HI,
        },
        {
          heading: 'संदिग्ध शुल्क या पैसे की मांग की रिपोर्ट कैसे करें',
          bullets: [
            'यदि कोई व्यक्ति FleetWala के नाम पर जॉइनिंग फीस, डिपॉजिट या रजिस्ट्रेशन शुल्क मांगे, तो भुगतान न करें और तुरंत Help & Support में रिपोर्ट करें।',
            'किसी के साथ भी OTP, UPI PIN, ATM PIN या बैंकिंग पासवर्ड साझा न करें।',
            'गलत शुल्क के संदेह में तिथि, राशि और ट्रांज़ैक्शन रेफ़रेंस आईडी के साथ fleetwala.app/support पर टिकट दर्ज करें।',
          ],
        },
      ],
    },
  },
  delete: {
    en: {
      slug: '/delete-account',
      title: 'Account & Data Deletion',
      shortTitle: 'Delete Account',
      version: POLICY_VERSION,
      effectiveDate: POLICY_EFFECTIVE_DATE,
      summary: 'Request deletion of your FleetWala account inside the app or from the web without reinstalling.',
      sections: [
        {
          heading: 'What Gets Deleted & What May Be Retained',
          bullets: [
            'Removed / Anonymized: Worker profile name, address/locality, education, skills, discoverability settings, saved jobs, and uploaded resume references in private storage.',
            'Withdrawn: Any active open job applications are marked withdrawn.',
            'Authentication Record: Account erasure requests are tracked and processed within 30 days.',
            'Minimal Retained Records: Anonymized audit/security records and fraud-prevention logs required by law or platform safety remain briefly until backup rotation expires.',
          ],
        },
      ],
    },
    hi: {
      slug: '/delete-account',
      title: 'खाता और डेटा हटाने का अनुरोध',
      shortTitle: 'खाता हटाएं',
      version: POLICY_VERSION,
      effectiveDate: POLICY_EFFECTIVE_DATE_HI,
      summary: 'ऐप के अंदर से या बिना ऐप इंस्टॉल किए सीधे वेब से अपना FleetWala खाता हटाने का अनुरोध करें।',
      sections: [
        {
          heading: 'कौन-सा डेटा हटाया जाता है',
          bullets: [
            'हटाया / अनाम किया जाता है: नाम, इलाका, शिक्षा, कौशल, प्रोफ़ाइल दृश्यता, सहेजी गई नौकरियां और अपलोड किए गए रिज़्यूमे रिकॉर्ड।',
            'वापस लिए जाते हैं: आपके सभी सक्रिय खुले आवेदन वापस (withdrawn) कर दिए जाते हैं।',
            'खाता रिकॉर्ड: पूर्ण Auth खाता हटाने की प्रक्रिया 30 दिनों के भीतर पूरी की जाती है।',
            'आवश्यक सुरक्षा रिकॉर्ड: कानून और धोखाधड़ी-रोकथाम के लिए आवश्यक न्यूनतम ऑडिट रिकॉर्ड बैकअप रोटेशन पूरा होने तक रखे जा सकते हैं।',
          ],
        },
      ],
    },
  },
  community: {
    en: {
      slug: '/community-guidelines',
      title: 'Community Guidelines & Safety',
      shortTitle: 'Community',
      version: POLICY_VERSION,
      effectiveDate: POLICY_EFFECTIVE_DATE,
      summary: 'Standards that keep job seekers and employers safe, honest, and respectful on FleetWala.',
      sections: [
        {
          heading: '1. Zero Fee & Zero Scam Guarantee',
          body: [
            'Never pay money to get a job interview, ID badge, uniform, or delivery slot. Any employer requesting fees or bank OTPs violates FleetWala policy and will be suspended.',
          ],
        },
        {
          heading: '2. Safe Interviews & Respectful Conduct',
          bullets: [
            'Meet employers at verified hubs or official business premises during daytime hours whenever possible.',
            'Share only necessary work details; never hand over original Aadhaar/PAN/driving licence cards or ATM cards.',
            'Keep chat messages respectful and job-related. Harassment, threats, or inappropriate language lead to blocking and account suspension.',
          ],
        },
        {
          heading: '3. Reporting, Blocking & Admin Escalation',
          bullets: [
            'Use Report on any job listing for fake jobs, salary mismatch, or joining-fee demands.',
            'Use Block inside a chat conversation to stop unwanted communication immediately.',
            'For urgent issues or follow-ups, submit a ticket through Help & Support (fleetwala.app/support).',
          ],
        },
      ],
    },
    hi: {
      slug: '/community-guidelines',
      title: 'कम्युनिटी गाइडलाइन्स और सुरक्षा',
      shortTitle: 'कम्युनिटी',
      version: POLICY_VERSION,
      effectiveDate: POLICY_EFFECTIVE_DATE_HI,
      summary: 'FleetWala पर सुरक्षित, ईमानदार और सम्मानजनक भर्ती अनुभव के नियम।',
      sections: [
        {
          heading: '1. कोई शुल्क नहीं — धोखाधड़ी से बचाव',
          body: [
            'इंटरव्यू, आईडी, यूनिफ़ॉर्म या डिलीवरी स्लॉट के लिए कभी भी पैसा न दें। पैसे या OTP मांगने वाले खातों को तुरंत निलंबित किया जाता है।',
          ],
        },
        {
          heading: '2. सुरक्षित इंटरव्यू और सम्मानजनक व्यवहार',
          bullets: [
            'संभव हो तो दिन के समय सत्यापित हब या आधिकारिक कार्यालय में इंटरव्यू दें।',
            'किसी को भी अपना मूल आधार/पैन/लाइसेंस या एटीएम कार्ड न सौंपें।',
            'चैट में सम्मानजनक और काम से जुड़ी बातचीत रखें।',
          ],
        },
        {
          heading: '3. रिपोर्ट और ब्लॉक कैसे करें',
          bullets: [
            'फर्जी जॉब, गलत सैलरी या शुल्क मांगने पर जॉब कार्ड में Report का उपयोग करें।',
            'अनुचित संदेश रोकने के लिए चैट में Block विकल्प चुनें।',
            'किसी भी सहायता के लिए Help & Support (fleetwala.app/support) पर टिकट दर्ज करें।',
          ],
        },
      ],
    },
  },
};
