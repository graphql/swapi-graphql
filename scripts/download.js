/**
 * Copyright (c) 2015-present, Facebook, Inc.
 * All rights reserved.
 *
 * This source code is licensed under the license found in the
 * LICENSE-examples file in the root directory of this source tree.
 */

import { URL } from 'url';
import { Agent } from 'https';
import { existsSync, writeFileSync } from 'fs';
import fetch from 'isomorphic-fetch';
import { swapiPath } from '../src/schema/constants';

const resources = [
  'people',
  'starships',
  'vehicles',
  'species',
  'planets',
  'films',
];

function replaceHttp(url) {
  let resultUrl = url;
  if (url.endsWith('/')) {
    resultUrl = url.slice(0, -1);
  }
  return (
    resultUrl
      .replaceAll(/http:\/\//g, 'https://')
      // normalize irregularities in the swapi.tech API
      .replaceAll('https://swapi.tech', 'https://www.swapi.tech')
  );
}

function normalizeUrl(url) {
  return replaceHttp(new URL(url).toString());
}

/**
 * Fill omitted relationships using the links on the other end.
 * Keep any relationship arrays supplied directly by SWAPI.
 */
function addReverseLinks(cache, records, sourceLinks, targetField) {
  const linksByTarget = new Map();

  for (const source of records) {
    for (const url of sourceLinks(source)) {
      const targetUrl = normalizeUrl(url);
      if (!linksByTarget.has(targetUrl)) {
        linksByTarget.set(targetUrl, new Set());
      }
      linksByTarget.get(targetUrl).add(source.url);
    }
  }

  for (const [url, links] of linksByTarget) {
    const entry = cache[url];
    if (entry) {
      const target = entry.properties || entry;
      if (target[targetField] == null) {
        target[targetField] = Array.from(links);
      }
    }
  }
}

/**
 * Iterate through the resources, fetch from the URL, convert the results into
 * objects, then generate and print the cache.
 */
async function cacheResources() {
  const agent = new Agent({ keepAlive: true });
  const cache = {};
  const records = {};

  for (const name of resources) {
    records[name] = [];
    let url = `${swapiPath}/${name}`;

    while (url != null) {
      // List endpoints return summaries unless expanded records are requested.
      const requestUrl = new URL(url);
      requestUrl.searchParams.set('expanded', 'true');
      const response = await fetch(requestUrl.toString(), { agent });
      if (!response.ok) {
        throw new Error(
          `SWAPI returned HTTP ${response.status} for ${requestUrl}`,
        );
      }
      const text = await response.text();

      const data = JSON.parse(replaceHttp(text));

      if (data.next) {
        data.next = normalizeUrl(data.next);
      }
      cache[normalizeUrl(url)] = data;
      for (const obj of data.result || data.results || []) {
        const item = obj.properties || obj;
        cache[normalizeUrl(obj.url || item.url)] = obj;
        records[name].push(item);
      }

      url = data.next || null;
    }
  }

  addReverseLinks(
    cache,
    records.people,
    person => (person.homeworld ? [person.homeworld] : []),
    'residents',
  );
  addReverseLinks(cache, records.films, film => film.planets || [], 'films');
  addReverseLinks(cache, records.films, film => film.species || [], 'films');
  addReverseLinks(
    cache,
    records.species,
    species => species.people || [],
    'species',
  );

  return cache;
}

const outfile = process.argv[2];
if (!outfile) {
  console.error('Missing output file!');
  process.exit(1);
}

if (!existsSync(outfile)) {
  console.log('Downloading cache...');

  cacheResources()
    .then(cache => {
      const data = JSON.stringify(cache, null, 2);
      writeFileSync(outfile, data, 'utf-8');
      console.log('Cached!');
    })
    .catch(function (err) {
      console.error(err);
      process.exit(1);
    });
}
