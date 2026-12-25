/**
 * AI Linker Rev03 proposal: one evidence model for three pilot product records.
 * Free research draft. Do not publish or merge until owner approval.
 *
 * Commercial fields are deliberately not represented as schema.org Offer when
 * price, inventory, or lead time has not been independently confirmed.
 */
const BASE = 'https://alscore.adminon.co.kr/products';

function evidenceProperties({ snapshotDate, readAt, commercialStatus, historicalPrice }) {
  const properties = [
    { '@type': 'PropertyValue', name: 'Source snapshot date', value: snapshotDate },
    { '@type': 'PropertyValue', name: 'Source read at', value: readAt },
    { '@type': 'PropertyValue', name: 'Current price status', value: commercialStatus },
    { '@type': 'PropertyValue', name: 'Stock status', value: commercialStatus },
    { '@type': 'PropertyValue', name: 'Lead time status', value: commercialStatus },
  ];
  if (historicalPrice) {
    properties.push({
      '@type': 'PropertyValue',
      name: 'Historical listed price (not current)',
      value: `${historicalPrice.value} ${historicalPrice.currency}`, 
      description: `Observed ${historicalPrice.observedOn}; not a current offer.`,
    });
  }
  return properties;
}

function product({ slug, type = 'Product', name, brand, model, description, facts, sources, evidence, category }) {
  const recordUrl = `${BASE}/${slug}/`;
  return {
    '@context': 'https://schema.org',
    '@type': type,
    '@id': `${recordUrl}#product`,
    name,
    url: recordUrl,
    ...(brand ? { brand: { '@type': 'Brand', name: brand } } : {}),
    ...(model ? { model } : {}),
    ...(category ? { category } : {}),
    ...(description ? { description } : {}),
    additionalProperty: [
      ...facts.map(([name, value]) => ({ '@type': 'PropertyValue', name, value })),
      ...evidenceProperties(evidence),
    ],
    subjectOf: sources.map(({ url, name: sourceName, type: sourceType = 'WebPage' }) => ({
      '@type': sourceType,
      name: sourceName,
      url,
    })),
    // Intentionally no offers: commercial terms are not currently verified.
  };
}

const records = [
  product({
    slug: 'ifm-pt5504',
    name: 'PT5504 pressure transmitter',
    brand: 'ifm electronic',
    model: 'PT5504',
    facts: [
      ['Application', 'Mobile machinery; liquids and gases'],
      ['Pressure type', 'Relative'],
      ['Measuring range', '0–10 bar'],
      ['Analogue output', '4–20 mA'],
      ['Supply voltage', '8–32 V DC'],
      ['Process connection', 'G 1/4 external thread'],
      ['Operating ambient temperature', '−40 to +100 °C'],
      ['Protection', 'IP67; IP69K (datasheet)'],
      ['Datasheet revision', 'PT5504-00, 2023-04-13'],
    ],
    sources: [
      { name: 'ifm PT5504 product page', url: 'https://www.ifm.com/gb/en/product/PT5504' },
      { name: 'ifm PT5504 datasheet, revision PT5504-00', type: 'DigitalDocument', url: 'https://media.ifm.com/dam/d3dc1888-8cd4-4e05-b055-f22fbb6372f7/Original/PT5504-00_EN-GB.pdf' },
    ],
    evidence: {
      snapshotDate: '2026-12-21',
      readAt: '2026-12-23T23:09:04.612218+09:00',
      commercialStatus: 'Not independently confirmed as of source read time',
    },
  }),
  product({
    slug: 'banner-m18-3',
    type: 'ProductGroup',
    name: 'M18-3 Series photoelectric sensors',
    brand: 'Banner Engineering',
    model: 'M18-3 Series',
    facts: [
      ['Form factor', '18 mm threaded metal barrel'],
      ['Housing', 'Nickel-plated brass'],
      ['Emitter', 'Visible red light'],
      ['Ambient temperature', '−40 to +70 °C'],
      ['Sensing mode options', 'Emitter/receiver, polarized retroreflective, retroreflective, diffuse, fixed field'],
      ['Document', 'Product manual dated 2026-04-10'],
      ['Product identity limitation', 'Series-level record; exact order code/configuration not established'],
    ],
    sources: [
      { name: 'Banner Engineering M18-3 Series', url: 'https://www.bannerengineering.com/us/en/products/sensors/photoelectric-sensors/m18-3-series.html' },
    ],
    evidence: {
      snapshotDate: '2026-12-21',
      readAt: '2026-12-23T23:09:04.612218+09:00',
      commercialStatus: 'Not independently confirmed as of source read time',
    },
  }),
  product({
    slug: 'kueqrv',
    name: '2027 Digital Planner',
    model: 'kueqrv',
    category: 'Digital planners',
    description: 'Dated English-language digital planner for 2027: a hyperlinked 492-page tablet PDF and printable A4 and US Letter PDFs (105 pages each). Includes monthly, weekly, daily, habit, budget and notes layouts.',
    facts: [
      ['Language', 'English'],
      ['Digital planner page count', '492 pages'],
      ['A4 printable page count', '105 pages'],
      ['US Letter printable page count', '105 pages'],
      ['Calendar coverage', '2027-01-01 through 2027-12-31'],
      ['Week start', 'Monday'],
      ['Delivery', 'Digital download, one ZIP archive'],
      ['Compatible apps listed by seller', 'GoodNotes 6, Notability, Noteshelf, Xodo, Samsung Notes'],
    ],
    sources: [
      { name: 'Seller listing: 2027 Digital Planner', url: 'https://consultantpro26.gumroad.com/l/2027-digital-planner' },
    ],
    evidence: {
      snapshotDate: '2026-12-21',
      readAt: '2026-12-23T23:09:04.612218+09:00',
      commercialStatus: 'Not independently confirmed as of source read time',
      historicalPrice: { value: '14.99', currency: 'USD', observedOn: '2026-12-21' },
    },
  }),
];

if (typeof module !== 'undefined') module.exports = { records };
if (typeof window !== 'undefined') window.AILinkerRev03Records = records;
