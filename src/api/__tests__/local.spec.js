/**
 * Copyright (c) 2015-present, Facebook, Inc.
 * All rights reserved.
 *
 * This source code is licensed under the license found in the
 * LICENSE-examples file in the root directory of this source tree.
 */

import { getFromLocalUrl } from '../local';
import { swapiPath } from '../../schema/constants';

describe('Local API Wrapper', () => {
  it('Gets a person', async () => {
    const luke = await getFromLocalUrl(`${swapiPath}/people/1`);
    expect(luke.properties.name).toBe('Luke Skywalker');
    const threePO = await getFromLocalUrl(`${swapiPath}/people/2`);
    expect(threePO.properties.name).toBe('C-3PO');
  });

  it('Gets pages', async () => {
    const firstPeople = await getFromLocalUrl(`${swapiPath}/people`);
    expect(firstPeople.results.length).toBe(10);
    expect(firstPeople.results[0].properties.name).toBe('Luke Skywalker');
    const secondPeople = await getFromLocalUrl(firstPeople.next);
    expect(secondPeople.results.length).toBe(10);
    expect(secondPeople.results[0].properties.name).toBe('Anakin Skywalker');
  });

  it('Gets first page by default', async () => {
    const people = await getFromLocalUrl(`${swapiPath}/people`);
    expect(people.results.length).toBe(10);
    expect(people.results[0].properties.name).toBe('Luke Skywalker');
  });
});
