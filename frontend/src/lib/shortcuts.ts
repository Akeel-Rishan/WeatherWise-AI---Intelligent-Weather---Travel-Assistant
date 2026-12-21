type ShortcutScope = 'Global' | 'Assistant composer' | 'Map' | 'Lists and menus';

export const shortcuts = [
  {
    id: 'search-slash',
    scope: 'Global',
    keys: ['/'],
    description: 'Focus location search',
    singleKey: true,
  },
  {
    id: 'search-command',
    scope: 'Global',
    keys: ['Ctrl / Command', 'K'],
    description: 'Focus location search',
    singleKey: false,
  },
  {
    id: 'assistant-send',
    scope: 'Assistant composer',
    keys: ['Enter'],
    description: 'Send a message',
    singleKey: true,
  },
  {
    id: 'assistant-newline',
    scope: 'Assistant composer',
    keys: ['Shift', 'Enter'],
    description: 'Insert a line break',
    singleKey: false,
  },
  {
    id: 'map-pan',
    scope: 'Map',
    keys: ['Arrow keys'],
    description: 'Pan when the map has focus',
    singleKey: true,
  },
  {
    id: 'map-zoom',
    scope: 'Map',
    keys: ['+ / −'],
    description: 'Zoom when the map has focus',
    singleKey: true,
  },
  {
    id: 'move',
    scope: 'Lists and menus',
    keys: ['Arrow keys'],
    description: 'Move between options',
    singleKey: true,
  },
  {
    id: 'dismiss',
    scope: 'Lists and menus',
    keys: ['Escape'],
    description: 'Close a menu, dialog or map popup',
    singleKey: true,
  },
] as const satisfies ReadonlyArray<{
  id: string;
  scope: ShortcutScope;
  keys: readonly string[];
  description: string;
  singleKey: boolean;
}>;

export function getGlobalShortcut(event: KeyboardEvent, singleKeyShortcuts: boolean) {
  if (
    event.defaultPrevented ||
    event.isComposing ||
    event.keyCode === 229 ||
    event.altKey ||
    event.repeat
  )
    return;
  const modified = event.ctrlKey || event.metaKey;
  if (!event.shiftKey && modified && event.key.toLowerCase() === 'k') return shortcuts[1];
  const target = event.target;
  if (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.closest('input, textarea, select, [role="textbox"], [contenteditable="true"]'))
  )
    return;
  if (singleKeyShortcuts && !modified && !event.shiftKey && event.key === '/') return shortcuts[0];
}
