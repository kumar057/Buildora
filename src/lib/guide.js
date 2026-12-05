const TOPICS = [
  [/budget|cost|price|estimate/i, 'Use the estimator with your floor area and a locally verified rate, and keep a contingency of around 5–10% for planning.'],
  [/cement|steel|material|brick|sand/i, 'Compare quotations with the same specification, quantity, taxes and delivery terms. Ask your engineer to approve structural materials.'],
  [/foundation|stage|schedule|timeline/i, 'Typical stages are planning, approvals, foundation, structure and finishing. Have an engineer confirm the sequence for your site.'],
  [/water|leak|damp/i, 'Plan waterproofing for roofs, wet areas and foundations before finishing, and test it before covering it.'],
];

export const offlineAnswer = (q) => TOPICS.find(([re]) => re.test(q))?.[1]
  ?? 'I can give basic pointers on budgets, materials, project stages and waterproofing.';
