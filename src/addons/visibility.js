export function filterVisibleAddons(addons, showHiddenAddons = true) {
  if (showHiddenAddons) return addons;
  return addons.filter(addon => addon?.config?.['secret-addon'] !== true && addon?.['secret-addon'] !== true);
}
