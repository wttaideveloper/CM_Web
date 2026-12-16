const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/**
 * Escapes author-supplied text before it is embedded in an eBook snippet.
 */
export function escapeEbookHtmlText(value: string): string {
  return value.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character] ?? character);
}

/**
 * Builds the semantic table snippet inserted by the eBook toolbar.
 *
 * The backend eBook sanitizer keeps table structure and `text-align` but drops
 * border/padding declarations, so presentation is handled by the editor CSS.
 */
export function buildEbookTableMarkup(): string {
  return [
    '<table>',
    '<thead><tr>',
    '<th style="text-align:left">Heading 1</th>',
    '<th style="text-align:left">Heading 2</th>',
    '</tr></thead>',
    '<tbody><tr>',
    '<td>Cell 1</td>',
    '<td>Cell 2</td>',
    '</tr></tbody>',
    '</table>',
    '<p><br></p>',
  ].join("");
}

/**
 * Builds a code block from the current selection, or a placeholder when the
 * selection is empty.
 */
export function buildEbookCodeMarkup(selectedText: string): string {
  const code = escapeEbookHtmlText(selectedText.trim() || "Reference or code");
  return `<pre><code>${code}</code></pre><p><br></p>`;
}
