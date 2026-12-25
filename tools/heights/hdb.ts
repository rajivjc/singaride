/** Writes HDB's storeys beside its outlines, joined by the rules in tools/hdb. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { matchStreets } from '../hdb/join.ts';

const cache = join(import.meta.dirname, '../../.cache/heights');
const read = (name: string): string => readFileSync(join(cache, `${name}.data`), 'utf8');
const outlines = (JSON.parse(read('hdb-outlines')) as { features: { geometry: unknown; properties: { ST_COD: string; BLK_NO: string } }[] }).features;
const facts = read('hdb-facts').trim().split(/\r?\n/).slice(1).map((line) => line.split(',')).map(([block, street, storeys]) => ({ block: block!, street: street!, storeys: Number(storeys) }));
const streets = matchStreets(outlines.map((o) => ({ code: o.properties.ST_COD, block: o.properties.BLK_NO })), facts);
const storeys = new Map(facts.map((f) => [`${f.street}|${f.block}`, f.storeys]));
writeFileSync(join(cache, 'hdb.json'), JSON.stringify(outlines.map((o) => ({
  geometry: o.geometry, storeys: storeys.get(`${streets.get(o.properties.ST_COD)}|${o.properties.BLK_NO}`) ?? 0,
}))));
