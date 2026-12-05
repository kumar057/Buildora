const TOPICS = [
  [/budget|cost|price|estimate/i, 'Use the estimator with your floor area and a locally verified rate, and keep a contingency of around 5–10% for planning.'],
  [/cement|steel|material|brick|sand/i, 'Compare quotations with the same specification, quantity, taxes and delivery terms. Ask your engineer to approve structural materials.'],
  [/foundation|stage|schedule|timeline/i, 'Typical stages are planning, approvals, foundation, structure and finishing. Have an engineer confirm the sequence for your site.'],
  [/water|leak|damp/i, 'Plan waterproofing for roofs, wet areas and foundations before finishing, and test it before covering it.'],
];

const TELUGU = 'AI సేవ ప్రస్తుతం అందుబాటులో లేదు. ఎస్టిమేటర్‌లో మీ విస్తీర్ణం, స్థానిక రేటుతో అంచనా వేయండి, 5–10% అదనపు నిధి ఉంచండి. నిర్మాణ, విద్యుత్ భద్రత విషయాలకు అర్హత గల నిపుణులను సంప్రదించండి.';

export const offlineAnswer = (q, language) => (language === 'te' || /[\u0C00-\u0C7F]/.test(q) ? TELUGU
  : TOPICS.find(([re]) => re.test(q))?.[1] ?? 'I can give basic pointers on budgets, materials, project stages and waterproofing.');
