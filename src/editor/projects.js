import { addonSummary } from '../addons/metadata.js';

export function getEditorProjects(state) {
  return Object.values(state.editorDrafts).map(draft => ({
    id: draft.id,
    config: draft.config,
    files: draft.files,
    title: draft.config?.title || draft.id,
    description: addonSummary(draft.config, draft.files) || 'Local editor draft',
    source: 'draft',
    published: Boolean(draft.publishedAt),
    installed: Boolean(state.addons[draft.id])
  }));
}
