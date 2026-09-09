import jsPDF from "jspdf";
import QRCode from "qrcode";
import coatOfArms from "@/assets/kenya-coat-of-arms.jpg";
import polyLogoAsset from "@/assets/nyamira-polytechnic-official.png.asset.json";

export type ConsentTemplate = "trainee" | "trainer" | "training";
export type ConsentLang = "en" | "sw";

export interface ConsentFormOptions {
  template: ConsentTemplate;
  language: ConsentLang;
  qrUrl: string;
  copies?: number;
  forMinors?: boolean;
  customPurposes?: string[]; // Used for training template; if set, replaces default trainee purposes
  customIntro?: string; // Used for training template; overrides default intro
  customDurationNote?: string; // Used for training template
  // ------- Training-specific customization (all optional) -------
  customTitle?: string; // Overrides the section title (training only)
  customWithdrawal?: string[]; // Overrides withdrawal bullets (training only)
  customSecurity?: string; // Overrides security paragraph (training only)
  customContact?: string; // Overrides contact block
  customSignFields?: { label: string; key?: string }[]; // Overrides sign fields (training only)
  sponsor?: string; // Optional sponsor / partner line printed under the title
  prefill?: {
    full_name?: string;
    id_number?: string;
    course_or_designation?: string;
    date?: string;
    department?: string;
    year_of_study?: string;
    organisation?: string;
    role_at_event?: string;
  };
  event?: {
    name: string;
    event_date: string;
    location?: string | null;
    organizer?: string | null;
    description?: string | null;
    purposes?: string[];
  };
}

const loadAsDataUrl = async (src: string): Promise<string> => {
  const res = await fetch(src);
  const blob = await res.blob();
  return await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
};

const t = (lang: ConsentLang, en: string, sw: string) => (lang === "sw" ? sw : en);

const sectionTitle = (template: ConsentTemplate, lang: ConsentLang) => {
  if (template === "trainer") {
    return t(lang,
      "CONSENT FORM FOR TRAINERS / STAFF FOR USE OF PERSONAL INFORMATION, PHOTOS & VIDEOS",
      "FOMU YA IDHINI YA WAKUFUNZI / WAFANYAKAZI KWA MATUMIZI YA TAARIFA BINAFSI, PICHA NA VIDEO");
  }
  if (template === "training") {
    return t(lang,
      "TRAINING-SPECIFIC CONSENT FORM FOR USE OF PERSONAL INFORMATION, PHOTOS & VIDEOS",
      "FOMU YA IDHINI YA MAFUNZO KWA MATUMIZI YA TAARIFA BINAFSI, PICHA NA VIDEO");
  }
  return t(lang,
    "CONSENT FORM FOR TRAINEES FOR USE OF PERSONAL INFORMATION, PHOTOS & VIDEOS",
    "FOMU YA IDHINI YA WANAFUNZI KWA MATUMIZI YA TAARIFA BINAFSI, PICHA NA VIDEO");
};

interface Body {
  intro: string;
  purposeHeading: string;
  purposeLead: string;
  purposes: string[];
  durationHeading: string;
  duration: string[];
  withdrawHeading: string;
  withdraw: string[];
  securityHeading: string;
  security: string;
  ackHeading: string;
  ack: string;
  signFields: { label: string; key?: string }[];
  contactHeading: string;
  contact: string;
}

const buildBody = (opts: ConsentFormOptions): Body => {
  const { template, language: lang, event } = opts;
  const dpoLine = t(lang,
    "For questions, concerns, or to withdraw consent, please contact: Principal / Data Protection Officer, The Nyamira National Polytechnic. Email: info@nyamirapoly.ac.ke",
    "Kwa maswali, wasiwasi au kuondoa idhini, tafadhali wasiliana na: Mkuu / Afisa wa Ulinzi wa Data, The Nyamira National Polytechnic. Barua pepe: info@nyamirapoly.ac.ke");

  if (template === "trainer") {
    return {
      intro: t(lang,
        "The Nyamira National Polytechnic seeks your consent as a trainer/member of staff to collect, use, and store your personal data, including photographs and videos taken during official duties, lectures, meetings, and training sessions. This information will be used for institutional reporting, marketing, and compliance with government regulations, in line with the Kenya Data Protection Act, 2019.",
        "The Nyamira National Polytechnic inaomba idhini yako ukiwa mkufunzi/mfanyakazi kukusanya, kutumia na kuhifadhi data yako binafsi, ikiwa ni pamoja na picha na video zilizopigwa wakati wa majukumu rasmi, mafunzo, mikutano na vikao vya mafunzo. Taarifa hii itatumika kwa ripoti za kitaasisi, masoko na kuzingatia kanuni za serikali, kwa mujibu wa Sheria ya Ulinzi wa Data ya Kenya, 2019."),
      purposeHeading: t(lang, "1. Purpose of Consent", "1. Madhumuni ya Idhini"),
      purposeLead: t(lang, "By signing this consent form, you authorize Nyamira National Polytechnic to:", "Kwa kusaini fomu hii, unaidhinisha Nyamira National Polytechnic kufanya yafuatayo:"),
      purposes: [
        t(lang, "Capture and use photographs and videos of you delivering training and in official institutional activities, meetings, events, and promotional materials.", "Kupiga na kutumia picha na video zako ukitoa mafunzo na katika shughuli rasmi za taasisi, mikutano, hafla na vifaa vya matangazo."),
        t(lang, "Publish these materials on institutional marketing platforms — the Polytechnic's website, official social media, reports, brochures, newsletters, event highlights, promotional videos and press releases.", "Kuchapisha vifaa hivi kwenye majukwaa ya masoko ya taasisi — tovuti ya Polytechnic, mitandao rasmi ya kijamii, ripoti, vipeperushi, majarida, mambo muhimu ya hafla, video za matangazo na taarifa za vyombo vya habari."),
        t(lang, "Collect and process your employment data for official use, including:", "Kukusanya na kuchakata data yako ya ajira kwa matumizi rasmi, ikijumuisha:"),
        t(lang, "   – Reporting to government agencies (Public Service Commission, Salaries & Remuneration Commission, TVETA, CDACC, KNEC, HELB and the Ministry of Education).", "   – Kuripoti kwa mashirika ya serikali (Public Service Commission, Salaries & Remuneration Commission, TVETA, CDACC, KNEC, HELB na Wizara ya Elimu)."),
        t(lang, "   – Payroll administration, pensions and benefits processing.", "   – Usimamizi wa mishahara, pensheni na uchakataji wa marupurupu."),
        t(lang, "   – Institutional planning, budget allocation and workforce audits.", "   – Mipango ya kitaasisi, mgawanyo wa bajeti na ukaguzi wa nguvu kazi."),
      ],
      durationHeading: t(lang, "2. Duration of Consent", "2. Muda wa Idhini"),
      duration: [
        t(lang, "Permanent and pensionable trainers / staff — until retirement or resignation (Public Service records-retention practice, aligned with Kenya DPA 2019 s.39 storage-limitation principle).", "Wakufunzi / wafanyakazi wa kudumu na wenye pensheni — hadi kustaafu au kujiuzulu (kanuni ya kutunza kumbukumbu ya Utumishi wa Umma, kulingana na kifungu cha 39 cha Sheria ya Ulinzi wa Data ya Kenya, 2019)."),
        t(lang, "Contract, casual, part-time and visiting trainers — for the duration of employment / contract and five (5) years post-employment, unless withdrawn earlier in writing.", "Wakufunzi wa mkataba, wa kawaida, wa muda na wa kutembelea — kwa muda wa ajira / mkataba na miaka mitano (5) baada ya kumaliza ajira, isipokuwa imeondolewa mapema kwa maandishi."),
      ],
      withdrawHeading: t(lang, "3. Right to Withdraw Consent", "3. Haki ya Kuondoa Idhini"),
      withdraw: [
        t(lang, "You may withdraw your consent at any time by submitting a written request to the Polytechnic's Human Resource Office, or digitally via the Data Guardian portal.", "Unaweza kuondoa idhini yako wakati wowote kwa kuwasilisha ombi la maandishi kwa Ofisi ya Rasilimali Watu ya Polytechnic, au kidijitali kupitia tovuti ya Data Guardian."),
        t(lang, "Upon withdrawal, the Polytechnic will stop using your images in any new promotional materials within 120 days.", "Baada ya kuondolewa, Polytechnic itasimamisha matumizi ya picha zako katika vifaa vipya vya matangazo ndani ya siku 120."),
        t(lang, "Previously published content (before the withdrawal request) may continue to be used.", "Maudhui yaliyochapishwa hapo awali (kabla ya ombi la kuondoa) yanaweza kuendelea kutumika."),
      ],
      securityHeading: t(lang, "4. Data Protection and Security", "4. Ulinzi na Usalama wa Data"),
      security: t(lang,
        "The Nyamira National Polytechnic is committed to safeguarding your data and will not share your personal information with third parties without explicit consent, except as required by law.",
        "The Nyamira National Polytechnic imejitolea kulinda data yako na haitashiriki taarifa zako za kibinafsi na wahusika wa tatu bila idhini wazi, isipokuwa inavyohitajika na sheria."),
      ackHeading: t(lang, "5. Acknowledgment and Signature", "5. Kukiri na Saini"),
      ack: t(lang,
        "By signing below, you acknowledge that you have read, understood, and agree to the terms outlined in this consent form.",
        "Kwa kusaini hapa chini, unakiri kuwa umesoma, umeelewa na unakubali masharti yaliyoainishwa katika fomu hii ya idhini."),
      signFields: [
        { label: t(lang, "Full Name", "Jina kamili"), key: "full_name" },
        { label: t(lang, "PF Number", "Nambari ya PF"), key: "id_number" },
        { label: t(lang, "Designation", "Cheo"), key: "course_or_designation" },
        { label: t(lang, "Department", "Idara"), key: "department" },
        { label: t(lang, "Signature", "Saini"), key: "signature" },
        { label: t(lang, "Date", "Tarehe"), key: "date" },
      ],
      contactHeading: t(lang, "Contact Information", "Mawasiliano"),
      contact: dpoLine,
    };
  }

  // ---------- Training-specific template ----------
  const isTraining = template === "training";
  if (isTraining) {
    const eventLine = event
      ? `"${event.name}" — ${new Date(event.event_date).toLocaleDateString()}${event.location ? ` • ${event.location}` : ""}${event.organizer ? ` • ${event.organizer}` : ""}`
      : "";
    const defaultIntro = t(lang,
        `This form seeks your consent to use your personal information, photos and videos in connection with the training/event ${eventLine}. This is a one-off event and processing is carried out solely for the purposes listed below, in line with the Kenya Data Protection Act, 2019.`,
        `Fomu hii inaomba idhini yako ya kutumia taarifa zako binafsi, picha na video kuhusiana na mafunzo/hafla ${eventLine}. Hii ni hafla ya mara moja na uchakataji unafanyika kwa madhumuni yaliyoorodheshwa hapa chini pekee, kwa mujibu wa Sheria ya Ulinzi wa Data ya Kenya, 2019.`);
    const trainingPurposesList = (opts.customPurposes && opts.customPurposes.length)
      ? opts.customPurposes
      : (event?.purposes && event.purposes.length)
        ? event.purposes
        : [
            t(lang, "Capture photographs and videos during this training/event for the event report and social-media coverage.", "Kupiga picha na video wakati wa mafunzo/hafla hii kwa ripoti ya hafla na chapisho la mitandao ya kijamii."),
            t(lang, "Contact you for related follow-ups, certificates and post-event evaluation.", "Kuwasiliana nawe kwa ufuatiliaji husika, vyeti na tathmini baada ya hafla."),
          ];
    const defaultDuration = t(lang,
      "This consent applies only to the named event and remains valid for five (5) years from the event date (aligned with DPA 2019 s.39 storage-limitation principle), unless withdrawn earlier in writing.",
      "Idhini hii inahusika na hafla iliyotajwa tu na inabaki halali kwa miaka mitano (5) kuanzia tarehe ya hafla (kulingana na kifungu cha 39 cha Sheria ya Ulinzi wa Data ya Kenya, 2019), isipokuwa imeondolewa mapema kwa maandishi.");
    return {
      intro: opts.customIntro || defaultIntro,
      purposeHeading: t(lang, "1. Purpose of Consent", "1. Madhumuni ya Idhini"),
      purposeLead: t(lang,
        "By signing this form, you authorize The Nyamira National Polytechnic to process your personal data for the following event-specific purposes only:",
        "Kwa kusaini fomu hii, unaidhinisha The Nyamira National Polytechnic kuchakata data yako binafsi kwa madhumuni maalum ya hafla yafuatayo tu:"),
      purposes: trainingPurposesList,
      durationHeading: t(lang, "2. Duration of Consent", "2. Muda wa Idhini"),
      duration: [opts.customDurationNote || defaultDuration],
      withdrawHeading: t(lang, "3. Right to Withdraw Consent", "3. Haki ya Kuondoa Idhini"),
      withdraw: (opts.customWithdrawal && opts.customWithdrawal.length) ? opts.customWithdrawal : [
        t(lang, "You may withdraw your consent for the use of your images and information by writing to the Polytechnic's Administration Office, or digitally via the Data Guardian portal.", "Unaweza kuondoa idhini kwa matumizi ya picha na taarifa zako kwa kuandika kwa Ofisi ya Utawala ya Polytechnic, au kidijitali kupitia tovuti ya Data Guardian."),
        t(lang, "Upon withdrawal, the Polytechnic will stop using your images in any new material within 120 days.", "Baada ya kuondolewa, Polytechnic itasimamisha matumizi ya picha zako katika vifaa vipya ndani ya siku 120."),
        t(lang, "This consent does not authorize any processing beyond the event scope described above.", "Idhini hii haitoi ruhusa ya uchakataji wowote nje ya wigo wa hafla ulioelezwa hapo juu."),
      ],
      securityHeading: t(lang, "4. Data Protection and Security", "4. Ulinzi na Usalama wa Data"),
      security: opts.customSecurity || t(lang,
        "The Nyamira National Polytechnic will not share your personal information with third parties without your explicit consent, except as required by law. Data may be processed by a cloud service provider on our behalf under appropriate contractual safeguards.",
        "The Nyamira National Polytechnic haitashirikisha taarifa zako binafsi na wahusika wa tatu bila idhini yako wazi, isipokuwa inavyohitajika na sheria. Data inaweza kuchakatwa na mtoa huduma wa wingu kwa niaba yetu chini ya hatua sahihi za mkataba."),
      ackHeading: t(lang, "5. Acknowledgment and Signature", "5. Kukiri na Saini"),
      ack: t(lang,
        "By signing below, you acknowledge that you have read, understood, and agree to the terms outlined in this event-specific consent form.",
        "Kwa kusaini hapa chini, unakiri kuwa umesoma, umeelewa na unakubali masharti yaliyoainishwa katika fomu hii ya idhini ya hafla."),
      signFields: (opts.customSignFields && opts.customSignFields.length) ? opts.customSignFields : [
        { label: t(lang, "Full Name", "Jina kamili"), key: "full_name" },
        { label: t(lang, "Organisation", "Shirika"), key: "organisation" },
        { label: t(lang, "Role at event", "Nafasi katika hafla"), key: "role_at_event" },
        { label: t(lang, "National ID (optional)", "Kitambulisho cha Kitaifa (hiari)"), key: "id_number" },
        { label: t(lang, "Signature", "Saini"), key: "signature" },
        { label: t(lang, "Date", "Tarehe"), key: "date" },
      ],
      contactHeading: t(lang, "Contact Information", "Mawasiliano"),
      contact: opts.customContact || dpoLine,
    };
  }

  // ---------- Trainee template ----------
  const intro = t(lang,
        "The Nyamira National Polytechnic collects and processes trainees' personal data to facilitate academic administration, government funding, and institutional marketing. This form seeks your consent to use your information, photographs, and videos for official purposes, in line with the Kenya Data Protection Act, 2019.",
        "The Nyamira National Polytechnic inakusanya na kuchakata data binafsi za wanafunzi kwa ajili ya usimamizi wa kitaaluma, ufadhili wa serikali, na masoko ya taasisi. Fomu hii inaomba idhini yako ya kutumia taarifa zako, picha na video kwa madhumuni rasmi, kwa mujibu wa Sheria ya Ulinzi wa Data ya Kenya, 2019.");

  const basePurposes = [
    t(lang, "Capture and use photographs and videos of you during classes, training sessions, meetings, and institutional events.", "Kupiga na kutumia picha na video zako wakati wa masomo, vikao vya mafunzo, mikutano na hafla za taasisi."),
    t(lang, "Publish these materials on institutional marketing platforms, including:", "Kuchapisha vifaa hivi kwenye majukwaa ya masoko ya taasisi, ikijumuisha:"),
    t(lang, "   – The Polytechnic's website and official social media platforms.", "   – Tovuti ya Polytechnic na mitandao rasmi ya kijamii."),
    t(lang, "   – Brochures, newsletters, and academic reports.", "   – Vipeperushi, majarida na ripoti za kitaaluma."),
    t(lang, "   – Press releases, promotional videos, and media campaigns.", "   – Taarifa za vyombo vya habari, video za matangazo na kampeni za media."),
    t(lang, "Collect and process your personal and academic data for submission to relevant government agencies, including:", "Kukusanya na kuchakata data yako binafsi na ya kitaaluma kwa ajili ya kuwasilisha kwa mashirika husika ya serikali, ikijumuisha:"),
    t(lang, "   – Ministry of Education – for student records and accreditation.", "   – Wizara ya Elimu – kwa kumbukumbu za wanafunzi na ithibati."),
    t(lang, "   – Higher Education Loans Board (HELB) – for loans and scholarships.", "   – Bodi ya Mikopo ya Elimu ya Juu (HELB) – kwa mikopo na ufadhili."),
    t(lang, "   – Kenya Universities and Colleges Central Placement Service (KUCCPS) – for admission and placement records.", "   – KUCCPS – kwa kumbukumbu za uandikishaji na uwekaji."),
    t(lang, "   – Kenya National Examination Council (KNEC) – for certification and examination records.", "   – Baraza la Mitihani la Kitaifa la Kenya (KNEC) – kwa vyeti na kumbukumbu za mitihani."),
    t(lang, "   – Curriculum Development, Assessment and Certification Council (CDACC) – for certification and examination records.", "   – CDACC – kwa vyeti na kumbukumbu za mitihani."),
    t(lang, "   – TVET MIS – for government budgetary allocation and funding for educational projects and scholarships.", "   – TVET MIS – kwa mgawanyo wa bajeti ya serikali na ufadhili wa miradi ya elimu na ufadhili."),
  ];

  return {
    intro,
    purposeHeading: t(lang, "1. Purpose of Consent", "1. Madhumuni ya Idhini"),
    purposeLead: t(lang,
      "By signing this form, you authorize The Nyamira National Polytechnic to:",
      "Kwa kusaini fomu hii, unaidhinisha The Nyamira National Polytechnic kufanya yafuatayo:"),
    purposes: basePurposes,
    durationHeading: t(lang, "2. Duration of Consent", "2. Muda wa Idhini"),
    duration: [
      t(lang, "For the entire period of your enrolment at The Nyamira National Polytechnic.", "Kwa muda wote wa uandikishaji wako katika The Nyamira National Polytechnic."),
      t(lang, "For five (5) years post-completion of studies (aligned with TVETA guideline on trainee record retention and DPA 2019 s.39 storage-limitation), unless withdrawn in writing.", "Kwa miaka mitano (5) baada ya kumaliza masomo (kulingana na mwongozo wa TVETA wa kutunza kumbukumbu za wanafunzi na kifungu cha 39 cha Sheria ya Ulinzi wa Data ya Kenya, 2019), isipokuwa imeondolewa kwa maandishi."),
    ],
    withdrawHeading: t(lang, "3. Right to Withdraw Consent", "3. Haki ya Kuondoa Idhini"),
    withdraw: [
      t(lang, "You may withdraw your consent for the use of your images and videos by submitting a written request to the Polytechnic's Administration Office, or digitally via the Data Guardian portal.", "Unaweza kuondoa idhini kwa matumizi ya picha na video zako kwa kuwasilisha ombi la maandishi kwa Ofisi ya Utawala ya Polytechnic, au kidijitali kupitia tovuti ya Data Guardian."),
      t(lang, "Upon withdrawal, the Polytechnic will stop using your images in any new promotional materials within 120 days.", "Baada ya kuondolewa, Polytechnic itasimamisha matumizi ya picha zako katika vifaa vipya vya matangazo ndani ya siku 120."),
      t(lang, "Previously published content (before the withdrawal request) may continue to be used.", "Maudhui yaliyochapishwa hapo awali (kabla ya ombi la kuondoa) yanaweza kuendelea kutumika."),
      t(lang, "Withdrawal does not affect mandatory data submissions required by government agencies.", "Kuondoa hakuathiri uwasilishaji wa lazima wa data unaohitajika na mashirika ya serikali."),
    ],
    securityHeading: t(lang, "4. Data Protection and Security", "4. Ulinzi na Usalama wa Data"),
    security: t(lang,
      "The Nyamira National Polytechnic is committed to safeguarding trainees' data. Your personal information will not be shared with third parties without your explicit consent, except as required by law. Data may be processed by a cloud service provider on our behalf under appropriate contractual safeguards in line with the Kenya Data Protection Act, 2019.",
      "The Nyamira National Polytechnic imejitolea kulinda data za wanafunzi. Taarifa zako za kibinafsi hazitashirikishwa na wahusika wa tatu bila idhini yako wazi, isipokuwa inavyohitajika na sheria. Data inaweza kuchakatwa na mtoa huduma wa wingu kwa niaba yetu chini ya hatua sahihi za mkataba kwa mujibu wa Sheria ya Ulinzi wa Data ya Kenya, 2019."),
    ackHeading: t(lang, "5. Acknowledgment and Signature", "5. Kukiri na Saini"),
    ack: t(lang,
      "By signing below, you acknowledge that you have read, understood, and agree to the terms outlined in this consent form.",
      "Kwa kusaini hapa chini, unakiri kuwa umesoma, umeelewa na unakubali masharti yaliyoainishwa katika fomu hii ya idhini."),
    signFields: [
      { label: t(lang, "Full Name", "Jina kamili"), key: "full_name" },
      { label: t(lang, "Admission Number", "Nambari ya Uandikishaji"), key: "id_number" },
      { label: t(lang, "Course", "Kozi"), key: "course_or_designation" },
      { label: t(lang, "Year of Study", "Mwaka wa Masomo"), key: "year_of_study" },
      { label: t(lang, "Signature", "Saini"), key: "signature" },
      { label: t(lang, "Date", "Tarehe"), key: "date" },
    ],
    contactHeading: t(lang, "Contact Information", "Mawasiliano"),
    contact: dpoLine,
  };
};

const drawHeader = (doc: jsPDF, coatUrl: string, logoUrl: string) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  // Left: coat of arms
  try { doc.addImage(coatUrl, "JPEG", 15, 12, 22, 22); } catch { /* noop */ }
  // Right: poly logo
  try { doc.addImage(logoUrl, "PNG", pageWidth - 39, 9, 24, 24); } catch { /* noop */ }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("MINISTRY OF EDUCATION", pageWidth / 2, 15, { align: "center" });
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text("STATE DEPARTMENT FOR TECHNICAL VOCATIONAL EDUCATION & TRAINING", pageWidth / 2, 19, { align: "center" });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("THE NYAMIRA NATIONAL POLYTECHNIC", pageWidth / 2, 24, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text("P.O BOX 382-40500, NYAMIRA", pageWidth / 2, 28, { align: "center" });
  doc.setFontSize(7);
  doc.setFont("helvetica", "italic");
  doc.text("Home of Innovation", pageWidth / 2, 31.5, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.text("Web: www.nyamirapoly.ac.ke  |  Email: info@nyamirapoly.ac.ke  |  Tel: 0794519220", pageWidth / 2, 35, { align: "center" });
  // separator
  doc.setDrawColor(150);
  doc.line(15, 37, pageWidth - 15, 37);
};

const renderOne = async (
  doc: jsPDF,
  opts: ConsentFormOptions,
  qrDataUrl: string,
  coatUrl: string,
  logoUrl: string,
  serial: string,
) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const left = 15;
  const right = pageWidth - 15;
  const usableWidth = right - left;

  drawHeader(doc, coatUrl, logoUrl);

  let y = 42;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  const titleText = (opts.template === "training" && opts.customTitle?.trim())
    ? opts.customTitle.trim().toUpperCase()
    : sectionTitle(opts.template, opts.language);
  const titleLines = doc.splitTextToSize(titleText, usableWidth);
  doc.text(titleLines, pageWidth / 2, y, { align: "center" });
  y += titleLines.length * 5 + 3;

  if (opts.sponsor?.trim()) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(9);
    const sLines = doc.splitTextToSize(`In partnership with: ${opts.sponsor.trim()}`, usableWidth);
    doc.text(sLines, pageWidth / 2, y, { align: "center" });
    y += sLines.length * 4 + 2;
  }

  const body = buildBody(opts);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text(t(opts.language, "Introduction", "Utangulizi"), left, y);
  y += 4;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const introLines = doc.splitTextToSize(body.intro, usableWidth);
  doc.text(introLines, left, y);
  y += introLines.length * 4 + 2;

  const section = (title: string, render: () => void) => {
    if (y > pageHeight - 60) { doc.addPage(); drawHeader(doc, coatUrl, logoUrl); y = 42; }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.text(title, left, y);
    y += 4;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    render();
    y += 2;
  };

  section(body.purposeHeading, () => {
    const leadLines = doc.splitTextToSize(body.purposeLead, usableWidth);
    doc.text(leadLines, left, y);
    y += leadLines.length * 4 + 1;
    for (const p of body.purposes) {
      const trimmed = p.trimStart();
      const isSub = /^[–\-•]/.test(trimmed) || p.startsWith("   ");
      const text = isSub ? `    ${trimmed.replace(/^[–\-•]\s*/, "– ")}` : `• ${p}`;
      const lines = doc.splitTextToSize(text, usableWidth - 4);
      if (y + lines.length * 4 > pageHeight - 40) { doc.addPage(); drawHeader(doc, coatUrl, logoUrl); y = 42; }
      doc.text(lines, left + 2, y);
      y += lines.length * 4 + 0.5;
    }
  });

  section(body.durationHeading, () => {
    for (const d of body.duration) {
      const lines = doc.splitTextToSize(`• ${d}`, usableWidth - 4);
      doc.text(lines, left + 2, y); y += lines.length * 4 + 0.5;
    }
  });

  section(body.withdrawHeading, () => {
    for (const w of body.withdraw) {
      const lines = doc.splitTextToSize(`• ${w}`, usableWidth - 4);
      if (y + lines.length * 4 > pageHeight - 40) { doc.addPage(); drawHeader(doc, coatUrl, logoUrl); y = 42; }
      doc.text(lines, left + 2, y); y += lines.length * 4 + 0.5;
    }
  });

  section(body.securityHeading, () => {
    const lines = doc.splitTextToSize(body.security, usableWidth);
    doc.text(lines, left, y); y += lines.length * 4;
  });

  section(body.ackHeading, () => {
    const lines = doc.splitTextToSize(body.ack, usableWidth);
    doc.text(lines, left, y); y += lines.length * 4 + 2;
    doc.setFontSize(9);
    for (const f of body.signFields) {
      if (y > pageHeight - 35) { doc.addPage(); drawHeader(doc, coatUrl, logoUrl); y = 42; }
      const prefillVal = (opts.prefill as Record<string, string | undefined> | undefined)?.[f.key] || "";
      doc.text(`${f.label}:`, left, y);
      doc.setDrawColor(120);
      doc.line(left + 42, y + 0.5, right - 50, y + 0.5);
      if (prefillVal) {
        doc.setFont("helvetica", "italic");
        doc.text(prefillVal, left + 44, y);
        doc.setFont("helvetica", "normal");
      }
      y += 8;
    }
  });

  // Guardian block for minors
  if (opts.forMinors) {
    if (y > pageHeight - 70) { doc.addPage(); drawHeader(doc, coatUrl, logoUrl); y = 42; }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.text(t(opts.language, "6. Parent / Guardian Consent (for signers under 18)", "6. Idhini ya Mzazi / Mlezi (kwa wasainaji chini ya miaka 18)"), left, y);
    y += 4;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    const gLines = doc.splitTextToSize(
      t(opts.language,
        "As the parent or legal guardian of the trainee/attendee named above, I confirm the trainee is under 18 years and I give consent on their behalf in line with the Kenya Data Protection Act, 2019 (s.33) and the Children Act, 2022.",
        "Ukiwa mzazi au mlezi halali wa mwanafunzi/mhudhuriaji aliyetajwa hapo juu, ninathibitisha kuwa mwanafunzi ana chini ya miaka 18 na ninatoa idhini kwa niaba yao kwa mujibu wa Sheria ya Ulinzi wa Data ya Kenya, 2019 (kifungu 33) na Sheria ya Watoto, 2022."),
      usableWidth);
    doc.text(gLines, left, y); y += gLines.length * 4 + 2;
    const gFields = [
      t(opts.language, "Parent / Guardian Full Name", "Jina kamili la Mzazi / Mlezi"),
      t(opts.language, "Guardian ID / Passport No.", "Nambari ya Kitambulisho ya Mlezi"),
      t(opts.language, "Relationship to signer", "Uhusiano na mwanafunzi"),
      t(opts.language, "Guardian Signature", "Saini ya Mlezi"),
      t(opts.language, "Date", "Tarehe"),
    ];
    for (const label of gFields) {
      if (y > pageHeight - 35) { doc.addPage(); drawHeader(doc, coatUrl, logoUrl); y = 42; }
      doc.text(`${label}:`, left, y);
      doc.setDrawColor(120);
      doc.line(left + 55, y + 0.5, right - 50, y + 0.5);
      y += 8;
    }
  }

  // QR code bottom-right
  const qrSize = 28;
  const qrX = right - qrSize;
  const qrY = pageHeight - qrSize - 18;
  try { doc.addImage(qrDataUrl, "PNG", qrX, qrY, qrSize, qrSize); } catch { /* noop */ }
  doc.setFontSize(7);
  doc.setFont("helvetica", "normal");
  doc.text(
    t(opts.language, "Scan to sign digitally", "Chambua kusaini kidijitali"),
    qrX + qrSize / 2, qrY + qrSize + 3, { align: "center" }
  );
  doc.setFontSize(6.5);
  const urlLines = doc.splitTextToSize(opts.qrUrl, qrSize + 10);
  doc.text(urlLines, qrX + qrSize / 2, qrY + qrSize + 6, { align: "center" });

  // Contact block (left of QR)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text(body.contactHeading, left, pageHeight - 30);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  const contactLines = doc.splitTextToSize(body.contact, usableWidth - qrSize - 8);
  doc.text(contactLines, left, pageHeight - 26);

  // Footer
  doc.setDrawColor(180);
  doc.line(left, pageHeight - 12, right, pageHeight - 12);
  doc.setFontSize(6.5);
  doc.setTextColor(110);
  doc.text(
    `Form v1.0  •  ${t(opts.language, "Generated", "Imezalishwa")}: ${new Date().toLocaleString()}  •  Serial: ${serial}  •  Kenya DPA 2019`,
    left, pageHeight - 8
  );
  doc.setTextColor(0);
};

export const generateConsentFormPdf = async (opts: ConsentFormOptions): Promise<Blob> => {
  const [coat, logo, qr] = await Promise.all([
    loadAsDataUrl(coatOfArms),
    loadAsDataUrl(polyLogoAsset.url),
    QRCode.toDataURL(opts.qrUrl, { margin: 1, width: 320, errorCorrectionLevel: "M" }),
  ]);

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const copies = Math.max(1, Math.min(opts.copies ?? 1, 100));
  for (let i = 0; i < copies; i++) {
    if (i > 0) doc.addPage();
    const serial = crypto.randomUUID().slice(0, 8).toUpperCase();
    await renderOne(doc, opts, qr, coat, logo, serial);
  }
  return doc.output("blob");
};

export const downloadConsentFormPdf = async (opts: ConsentFormOptions) => {
  const blob = await generateConsentFormPdf(opts);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const ts = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  a.href = url;
  a.download = `consent-form-${opts.template}-${opts.language}-${ts}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};