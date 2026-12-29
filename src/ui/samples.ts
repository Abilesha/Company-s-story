import main from '../data/filings.json?raw'
import declining from '../data/samples/declining.json?raw'
import empty from '../data/samples/empty.json?raw'
import growing from '../data/samples/growing.json?raw'
import long from '../data/samples/long.json?raw'
import messy from '../data/samples/messy.json?raw'
import spike from '../data/samples/spike.json?raw'
import revised from '../data/samples/revised.json?raw'
import fast from '../data/samples/fast.json?raw'
import sparse from '../data/samples/sparse.json?raw'

/** Raw text on purpose: samples go through the same reading step as an uploaded file. */
export const DEFAULT_TEXT = main

export const SAMPLES = [
  { name: 'Tarangini Packaging', about: 'The original file', text: main },
  { name: 'Always growing', about: '6 years', text: growing },
  { name: 'In decline', about: '6 years', text: declining },
  { name: 'Very little data', about: '1 year', text: sparse },
  { name: 'Very long history', about: '40 years', text: long },
  { name: 'One odd figure', about: '₹100 crore among ₹10 crore years', text: spike },
  { name: 'Highest figure revised', about: 'An old figure was replaced', text: revised },
  { name: 'Very fast growth', about: 'Large but genuine jumps', text: fast },
  { name: 'Messy records', about: 'Bad dates and units', text: messy },
  { name: 'No filings', about: 'An empty list', text: empty },
]
