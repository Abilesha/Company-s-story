/** Writes the made-up companies used in tests and in the "Try another company" menu. */
import { writeFileSync } from 'node:fs'

type Row = [year: number, revenue: number, profit: number]
const fy = (y: number) => `${y}-${String((y + 1) % 100).padStart(2, '0')}`
const accounts = (rows: Row[], unit = 'lakhs') => rows.map(([y, revenue, profit], i) => ({
  id: `T${1000 + i * 10}`, form: 'Accounts', filed: `${y + 1}-10-28`, financial_year: fy(y), unit, revenue, profit,
}))
const note = 'This company and every figure are made up.'
const save = (name: string, data: unknown) => writeFileSync(`src/data/samples/${name}.json`, JSON.stringify(data, null, 1) + '\n')

save('growing', { note, company: 'Nilgiri Dairy Private Limited', filings: [
  { id: 'T990', form: 'Incorporation', filed: '2018-04-09', financial_year: null, directors: ['Latha Menon'], capital_inr: 500000 },
  ...accounts([[2018, 42, 2.1], [2019, 61, 4], [2020, 88, 7.2], [2021, 130, 12], [2022, 171, 17.5], [2023, 236, 26]]),
] })
save('declining', { note, company: 'Kaveri Printers Limited', filings: accounts([[2017, 820, 61], [2018, 790, 44], [2019, 640, 9], [2020, 455, -38], [2021, 390, -52], [2022, 301, -71]]) })
save('sparse', { note, company: 'Two Rivers Private Limited', filings: [
  { id: 'T1', form: 'Incorporation', filed: '2023-06-12', financial_year: null, directors: ['Sana Qureshi', 'Dev Pillai'], capital_inr: 100000 },
  { id: 'T2', form: 'Accounts', filed: '2024-10-20', financial_year: '2023-24', unit: 'rupees', revenue: 640000, profit: -85000 },
  { id: 'T3', form: 'Annual return', filed: '2024-11-20', financial_year: '2023-24', shareholders: 2 },
] })
save('long', { note, company: 'Sri Venkateswara Agro Processing, Cold Storage, Warehousing and General Trading Company of Southern India Private Limited',
  filings: accounts(Array.from({ length: 40 }, (_, i): Row => {
    const dip = i > 11 && i < 15 ? 0.7 : i > 26 && i < 29 ? 0.75 : 1
    const sales = Math.round(30 * 1.13 ** i * dip * 10) / 10
    return [1985 + i, sales, Math.round(sales * (dip < 1 ? -0.04 : 0.07) * 10) / 10]
  })) })
save('messy', { company: 'Mixed Up Records LLP', filings: [
  { id: 'M1', form: 'Accounts', filed: '31/02/2020', financial_year: '2018-19', unit: 'lakhs', revenue: '1,20.5', profit: '8' },
  { id: 'M2', form: 'Accounts', filed: '2020-10-30', financial_year: '2019-20', unit: 'bags', revenue: 140, profit: 10 },
  { id: 'M3', form: 'Accounts', filed: '2021-10-30', financial_year: '2020-22', unit: 'lakhs', revenue: 150, profit: 11 },
  { id: 'M4', form: 'Accounts', filed: '2022-10-30', financial_year: '2021-22', unit: 'lakhs', revenue: 'n/a', profit: null },
  'not a record', null, {}, { form: 'Office moved', filed: '2022-05-01' }, { form: 'Loan repaid', filed: 'soon', amount_inr: 50000 },
] })
save('empty', { company: 'Blank Slate Private Limited', filings: [] })

save('spike', { note, company: 'Malabar Ceramics Private Limited', filings: accounts([[2018, 9.2, 0.7], [2019, 9.8, 0.8], [2020, 100, 8.1], [2021, 10.6, 0.9], [2022, 11.4, 1], [2023, 12.3, 1.1]], 'crores') })
save('revised', { note, company: 'Godavari Furniture Private Limited', filings: [
  ...accounts([[2019, 310, 22], [2020, 340, 25], [2021, 690, 61], [2022, 385, 28], [2023, 420, 33]]),
  { id: 'T1025', form: 'Accounts', filed: '2023-02-14', financial_year: '2021-22', unit: 'lakhs', revenue: 362, profit: 26, note: 'Revised' },
] })
save('fast', { note, company: 'Deccan Solar Private Limited', filings: [
  { id: 'T990', form: 'Incorporation', filed: '2019-05-20', financial_year: null, directors: ['Ira Bose', 'Kabir Shah'], capital_inr: 100000 },
  ...accounts([[2019, 12, -4], [2020, 95, -10], [2021, 420, 18], [2022, 1650, 140], [2023, 5200, 510]]),
] })
