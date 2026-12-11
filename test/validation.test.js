import test from 'node:test';
import assert from 'node:assert/strict';
import { createAddonTemplate } from '../src/editor/template.js';
import { matchesUrl, normalizePath, validatePackage, validateSettings, validateSvg } from '../src/addons/validation.js';
import { renderSettingsForm } from '../src/components/settings-form.js';
import { addonSummary } from '../src/addons/metadata.js';

test('settings form tolerates addons with an empty env object', () => {
  assert.doesNotThrow(() => renderSettingsForm({ config: { env: {} }, settings: {} }, null));
});

test('default addon template passes package validation', () => {
  const files=createAddonTemplate();
  assert.equal(Object.hasOwn(files,'README.md'),false);
  const result=validatePackage(JSON.parse(files['config.json']),files);
  assert.equal(result.valid,true,result.errors.join('\n'));
});

test('secret-addon is an optional boolean config property', () => {
  const files=createAddonTemplate();
  const config=JSON.parse(files['config.json']);
  config['secret-addon']=true;
  assert.equal(validatePackage(config,files).valid,true);
  config['secret-addon']=false;
  assert.equal(validatePackage(config,files).valid,true);
  config['secret-addon']='true';
  assert.match(validatePackage(config,files).errors.join(' '),/secret-addon must be a boolean/);
});

test('addon summaries prefer an optional short description and retain the long-description fallback', () => {
  const files = createAddonTemplate();
  const config = JSON.parse(files['config.json']);
  assert.equal(addonSummary(config, files), 'A concise summary of what this addon does.');
  delete config['short-description'];
  assert.match(addonSummary(config, files), /^My First Addon Describe what this addon does/);
});

test('Phosphor icon names are free-form and do not require a bundled icon registry', () => {
  const files=createAddonTemplate();
  const config=JSON.parse(files['config.json']);
  config.logo.name='custom-icon-name-not-in-a-registry';
  assert.equal(validatePackage(config,files).valid,true);
});

test('package validation identifies missing config, permission, and declared entry files', () => {
  const files=createAddonTemplate();delete files['config.json'];delete files['content.js'];
  const config=JSON.parse(createAddonTemplate()['config.json']);config.permissions=[];
  const result=validatePackage(config,files);
  assert.match(result.errors.join(' '),/Missing config\.json/);
  assert.match(result.errors.join(' '),/contentScript permission/);
  assert.match(result.errors.join(' '),/entry-point file not found/);
});

test('package validation parses config.json and matches its stable ID', () => {
  const files = createAddonTemplate(); const config = JSON.parse(files['config.json']);
  files['config.json'] = '{';
  assert.match(validatePackage(config, files).errors.join(' '), /config\.json is not valid JSON/);
  files['config.json'] = JSON.stringify({ ...config, id: 'other-addon' });
  assert.match(validatePackage(config, files).errors.join(' '), /ID does not match/);
});

test('background scripts require the background permission and a packaged JavaScript entry file', () => {
  const files = createAddonTemplate();
  const config = JSON.parse(files['config.json']);
  config.background = 'background.js';
  config.permissions.push('background');
  files['background.js'] = "extensify.on('start', () => {});";
  assert.equal(validatePackage(config, files).valid, true);
  config.permissions = config.permissions.filter(permission => permission !== 'background');
  assert.match(validatePackage(config, files).errors.join(' '), /Declare the background permission/);
  config.permissions.push('background');
  config.background = '../background.js';
  assert.match(validatePackage(config, files).errors.join(' '), /Unsafe file path/);
  config.background = 'missing.js';
  assert.match(validatePackage(config, files).errors.join(' '), /Background script file not found/);
});

test('context menu actions require permission and a packaged JavaScript file', () => {
  const files = createAddonTemplate();
  const config = JSON.parse(files['config.json']);
  config.contextMenus = [{ id: 'copy-selection', title: 'Copy selection', js: 'menu.js', matches: ['https://example.com/*'] }];
  files['menu.js'] = '';
  assert.match(validatePackage(config, files).errors.join(' '), /Declare the contextMenus permission/);
  config.permissions.push('contextMenus');
  assert.equal(validatePackage(config, files).valid, true);
  config.contextMenus[0].js = 'missing.js';
  assert.match(validatePackage(config, files).errors.join(' '), /packaged JavaScript file/);
});

test('button settings require a packaged JavaScript file and accept popup-only visibility', () => {
  const files = createAddonTemplate();
  const config = JSON.parse(files['config.json']);
  config.env = {
    printTest: { type: 'button', displayName: 'Show greeting', visibility: true, fileToRun: 'printTest.js', onlyInPopup: false }
  };
  files['printTest.js'] = 'console.log("Hello");';
  assert.equal(validatePackage(config, files).valid, true);

  config.env.printTest.fileToRun = 'missing.js';
  assert.match(validatePackage(config, files).errors.join(' '), /file not found: missing\.js/);
  config.env.printTest.fileToRun = 'addon-description.md';
  assert.match(validatePackage(config, files).errors.join(' '), /must point to a JavaScript file/);
  config.env.printTest.fileToRun = 'printTest.js';
  config.env.printTest.onlyInPopup = 'yes';
  assert.match(validatePackage(config, files).errors.join(' '), /onlyInPopup must be a boolean/);
});

test('settings schema validates choices and bounds', () => {
  assert.deepEqual(validateSettings({theme:{type:'select'},count:{type:'number',min:4,max:2}}),['Select setting “theme” needs choices.','Setting “count” has min greater than max.']);
});

test('settings schema accepts display names and info text', () => {
  assert.deepEqual(validateSettings({
    sideBarKeybind: { type: 'string', default: 'Ctrl+B', displayName: 'Keybind to open sidebar:', info: 'Shortcut help.' }
  }), []);
  assert.match(validateSettings({ setting: { type: 'string', displayName: 42, info: true } }).join(' '), /displayName.*info/);
});

test('paths reject traversal and normalize separators', () => {
  assert.equal(normalizePath('assets\\icon.svg'),'assets/icon.svg');
  assert.throws(()=>normalizePath('../escape.js'),/Unsafe file path/);
  assert.throws(()=>normalizePath('/root.js'),/Unsafe file path/);
});

test('SVG validation rejects active and remote content', () => {
  assert.equal(validateSvg('<svg xmlns="http://www.w3.org/2000/svg"><path fill="#fff"/></svg>'),true);
  assert.throws(()=>validateSvg('<svg><script>alert(1)</script></svg>'),/unsafe content/);
  assert.throws(()=>validateSvg('<svg><image href="https://example.com/x.png"/></svg>'),/unsafe content/);
});

test('URL match patterns support scheme and subdomain wildcards', () => {
  assert.equal(matchesUrl('https://*.example.com/*','https://shop.example.com/product'),true);
  assert.equal(matchesUrl('https://*.example.com/*','http://shop.example.com/product'),false);
  assert.equal(matchesUrl('https://example.com/articles/*','https://example.com/help'),false);
  assert.equal(matchesUrl('<all_urls>','https://example.com/'),true);
});
