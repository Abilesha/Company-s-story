const WORDS = ['packaging', 'textile', 'textiles', 'foods', 'software', 'technologies', 'logistics', 'pharma', 'pharmaceuticals', 'chemicals',
  'steel', 'motors', 'electronics', 'constructions', 'construction', 'infrastructure', 'realty', 'jewellers', 'plastics', 'paper', 'printers', 'printing',
  'furniture', 'ceramics', 'cement', 'dairy', 'agro', 'exports', 'hotels', 'hospitality', 'travels', 'healthcare', 'education', 'finance',
  'power', 'solar', 'engineering', 'garments', 'apparel', 'footwear', 'toys', 'tools', 'machinery', 'transport', 'retail', 'media']

/** Says what the business does only as far as the file allows, which is usually its name. */
export function describeActivity(company: string): string {
  const word = company.split(/[^\p{L}]+/u).find((w) => WORDS.includes(w.toLowerCase()))
  return word
    ? `Its name includes “${word}”, but none of these filings describe what the business does.`
    : 'None of these filings describe what the business does.'
}
