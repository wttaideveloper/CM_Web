/** Editable label and hint used while renaming a blog form field. */
export interface FieldLabelPlaceholderState {
  /** Value to render in the text input while editing. */
  readonly label: string;
  /** Existing label to reveal as the input hint. */
  readonly placeholder: string;
}

/**
 * Moves an already assigned field label into the input hint so the field can be
 * renamed without manually deleting the generated label first.
 */
export function beginFieldLabelEdit(label: string, fallbackPlaceholder: string): FieldLabelPlaceholderState {
  const existingLabel = label.trim();
  return {
    label: "",
    placeholder: existingLabel || fallbackPlaceholder,
  };
}

/**
 * Restores a stashed label when the input is left empty, while preserving any
 * replacement label the author typed.
 */
export function restoreFieldLabel(label: string, stashedPlaceholder: string, fallbackLabel: string): string {
  if (label.trim()) return label;
  return stashedPlaceholder.trim() || fallbackLabel;
}
