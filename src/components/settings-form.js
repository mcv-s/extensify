import { updateAddonSettings } from '../addons/install.js';
import { runEnvButton } from '../addons/run-env-button.js';
import { attachLiquidFill } from '../editor/liquid-button.js';

export function renderSettingsForm(addon, root, { surface = 'addon' } = {}) {
  if (!root) return;
  root.replaceChildren();
  const env = addon.config.env ?? {};
  const entries = Object.entries(env).filter(([, schema]) => schema.visibility !== false);
  if (!entries.length) { root.innerHTML = '<p class="muted">This addon has no configurable settings.</p>'; return; }
  for (const [key, schema] of entries) {
    if (schema.type === 'button') {
      if (surface !== 'popup' && schema.onlyInPopup === true) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button primary liquid-button setting-action';
      const displayName = schema.displayName ?? schema.label ?? key;
      const label = document.createElement('span');
      label.className = 'setting-action-label';
      label.textContent = displayName;
      button.append(label);
      button.setAttribute('aria-label', displayName);
      button.dataset.settingAction = key;
      const info = schema.info ?? schema.description;
      if (info) {
        button.dataset.tooltip = info;
        button.setAttribute('aria-description', info);
      }
      let errorMessage = null;
      let resetTimer = null;
      button.addEventListener('click', async () => {
        button.disabled = true;
        clearTimeout(resetTimer);
        resetTimer = null;
        errorMessage?.remove();
        errorMessage = null;
        setButtonLabel(button, displayName);
        button.classList.remove('setting-action-failed');
        try {
          await runEnvButton(addon.id, key);
          await showButtonSuccess(button);
        } catch (error) {
          setButtonResultIcon(button, 'x-circle');
          errorMessage = document.createElement('small');
          errorMessage.className = 'setting-action-error';
          errorMessage.setAttribute('role', 'alert');
          errorMessage.textContent = error instanceof Error ? error.message : String(error);
          button.after(errorMessage);
          button.classList.add('setting-action-failed');
        } finally {
          button.disabled = false;
          resetTimer = setTimeout(() => {
            setButtonLabel(button, displayName);
            button.classList.remove('setting-action-failed');
            resetTimer = null;
          }, 5000);
        }
      });
      attachLiquidFill(button);
      root.append(button);
      continue;
    }

    const label = document.createElement('label');
    label.className = schema.type === 'boolean' ? 'setting-field setting-toggle-field' : 'setting-field';
    const title = document.createElement('span'); title.className = 'setting-label'; title.textContent = schema.displayName ?? schema.label ?? key;
    let input;
    if (schema.type === 'boolean') { input = document.createElement('input'); input.type = 'checkbox'; input.checked = Boolean(addon.settings[key]); }
    else if (schema.type === 'textarea' || schema.type === 'json') { input = document.createElement('textarea'); input.value = schema.type==='json'&&typeof addon.settings[key]==='object'?JSON.stringify(addon.settings[key],null,2):addon.settings[key] ?? ''; }
    else if (schema.type === 'select') { input = document.createElement('select'); for (const choice of schema.choices ?? []) { const option = document.createElement('option'); option.value = typeof choice === 'object' ? choice.value : choice; option.textContent = typeof choice === 'object' ? choice.label : choice; input.append(option); } input.value = addon.settings[key] ?? schema.default ?? ''; }
    else { input = document.createElement('input'); input.type = ({ number:'number',slider:'range',color:'color',url:'url',password:'password' })[schema.type] ?? 'text'; input.value = addon.settings[key] ?? schema.default ?? ''; if (schema.min != null) input.min = schema.min; if (schema.max != null) input.max = schema.max; if (schema.step != null) input.step = schema.step; if (schema.placeholder) input.placeholder = schema.placeholder; }
    input.dataset.setting = key;
    const info = schema.info ?? schema.description;
    if (info) title.dataset.tooltip = info;
    label.append(title);
    if (schema.type === 'boolean') { const row = document.createElement('span'); row.className = 'switch-row'; row.append(input); label.append(row); }
    else { label.append(input); }
    root.append(label);
  }
  root.addEventListener('change', async event => {
    const input = event.target.closest('[data-setting]'); if (!input) return;
    let value = input.type === 'checkbox' ? input.checked : input.type === 'number' || input.type === 'range' ? Number(input.value) : input.value;
    if (input.tagName === 'TEXTAREA' && env[input.dataset.setting].type === 'json') { try { value = JSON.parse(input.value); } catch { input.setCustomValidity('Enter valid JSON.'); input.reportValidity(); return; } }
    input.setCustomValidity(''); await updateAddonSettings(addon.id, { [input.dataset.setting]: value });
  });
}

function setButtonResultIcon(button, name) {
  const namespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(namespace, 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.7');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  if (name === 'x-circle') {
    const circle = document.createElementNS(namespace, 'circle');
    circle.setAttribute('cx', '12');
    circle.setAttribute('cy', '12');
    circle.setAttribute('r', '9');
    svg.append(circle);
  }
  const path = document.createElementNS(namespace, 'path');
  path.setAttribute('d', name === 'check' ? 'm5 12 4 4L19 6' : 'm15 9-6 6m0-6 6 6');
  svg.append(path);
  replaceButtonContent(button, svg);
  return svg;
}

function setButtonLabel(button, text) {
  const label = document.createElement('span');
  label.className = 'setting-action-label';
  label.textContent = text;
  replaceButtonContent(button, label);
}

function replaceButtonContent(button, content) {
  const canvas = button.querySelector('.liquid-canvas');
  button.replaceChildren(...(canvas ? [canvas] : []), content);
}

async function showButtonSuccess(button) {
  const label = button.querySelector('.setting-action-label');
  if (!label || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    setButtonResultIcon(button, 'check');
    return;
  }

  await finishAnimation(label.animate(
    [{ opacity: 1 }, { opacity: 0 }],
    { duration: 160, easing: 'ease-out', fill: 'forwards' }
  ));
  const check = setButtonResultIcon(button, 'check');
  await finishAnimation(check.animate(
    [{ opacity: 0 }, { opacity: 1 }],
    { duration: 210, easing: 'ease-out' }
  ));
}

function finishAnimation(animation) {
  return new Promise(resolve => {
    animation.addEventListener('finish', resolve, { once: true });
    animation.addEventListener('cancel', resolve, { once: true });
  });
}
