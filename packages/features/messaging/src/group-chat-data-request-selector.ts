export const GROUP_DATA_REQUEST_MAX_VISIBLE_OPTIONS = 12;

export type GroupDataRequestSelectPresentation = {
  size: number;
  scrollable: boolean;
};

/** Uses the native select popup for short lists and an accessible native listbox for long lists. */
export function getGroupDataRequestSelectPresentation(optionCount: number): GroupDataRequestSelectPresentation {
  const scrollable = optionCount > GROUP_DATA_REQUEST_MAX_VISIBLE_OPTIONS;
  return { size: scrollable ? GROUP_DATA_REQUEST_MAX_VISIBLE_OPTIONS : 0, scrollable };
}
