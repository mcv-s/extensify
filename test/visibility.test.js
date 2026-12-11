import test from 'node:test';
import assert from 'node:assert/strict';
import { filterVisibleAddons } from '../src/addons/visibility.js';
import { getEditorProjects } from '../src/editor/projects.js';

test('hidden addons are filtered from installed and search results only when the preference is off', () => {
  const installed = [
    { id: 'public-addon', config: {} },
    { id: 'secret-addon', config: { 'secret-addon': true } },
    { id: 'false-addon', config: { 'secret-addon': false } }
  ];
  assert.equal(filterVisibleAddons(installed, true).length, 3);
  assert.deepEqual(filterVisibleAddons(installed, false).map(addon => addon.id), ['public-addon', 'false-addon']);

  const searchResults = [
    { id: 'matching-public', title: 'Matching public addon', 'secret-addon': false },
    { id: 'matching-secret', title: 'Matching secret addon', 'secret-addon': true }
  ];
  assert.deepEqual(filterVisibleAddons(searchResults, false).map(addon => addon.id), ['matching-public']);
});

test('secret addons remain in Editor projects regardless of the visibility preference', () => {
  const project = {
    id: 'secret-addon',
    config: { id: 'secret-addon', title: 'Secret addon', 'secret-addon': true },
    files: {}
  };
  const projects = getEditorProjects({
    preferences: { showHiddenAddons: false },
    editorDrafts: { [project.id]: project },
    addons: {}
  });
  assert.deepEqual(projects.map(item => item.id), ['secret-addon']);
});
