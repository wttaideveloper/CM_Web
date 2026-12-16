"use client";

import { useEffect, useRef, type FormEvent } from "react";
import { safeBlogExternalUrl, sanitizeBlogPostHtml } from "@ihp/shared";

/** Props for the visual Blog rich-text editor. */
export interface RichTextEditorProps {
  /** Current editor value as HTML. */
  readonly value: string;
  /** Receives the edited HTML after user input or toolbar formatting. */
  readonly onChange: (html: string) => void;
  /** Placeholder shown while the editor is empty. */
  readonly placeholder?: string;
  /** Tailwind class controlling the editor's outer height. */
  readonly minHeightClass?: string;
}

/** Renders a visual, toolbar-based HTML editor so authors never edit markup by hand. */
export function RichTextEditor({
  value,
  onChange,
  placeholder = "Write article content...",
  minHeightClass = "min-h-[160px]",
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const isTypingRef = useRef(false);
  const lastRangeRef = useRef<Range | null>(null);

  // External resets must update the DOM, but keystrokes must not move the caret.
  useEffect(() => {
    const element = editorRef.current;
    if (!element) return;
    if (isTypingRef.current) {
      isTypingRef.current = false;
      return;
    }
    const safeValue = sanitizeBlogPostHtml(value);
    if (element.innerHTML !== safeValue) {
      element.innerHTML = safeValue;
    }
  }, [value]);

  const handleInput = (event: FormEvent<HTMLDivElement>) => {
    isTypingRef.current = true;
    onChange(sanitizeBlogPostHtml(event.currentTarget.innerHTML));
  };

  const syncEditor = () => {
    if (!editorRef.current) return;
    isTypingRef.current = true;
    onChange(sanitizeBlogPostHtml(editorRef.current.innerHTML));
  };

  const handleFormat = (command: "bold" | "italic" | "underline" | "insertUnorderedList" | "insertOrderedList") => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    const selection = window.getSelection();
    const savedRange = (selection && selection.rangeCount > 0 ? selection.getRangeAt(0).cloneRange() : null) || lastRangeRef.current;
    if (savedRange && selection) {
      selection.removeAllRanges();
      selection.addRange(savedRange);
    }
    document.execCommand(command, false);
    syncEditor();
  };

  const handleLink = () => {
    const editor = editorRef.current;
    if (!editor) return;
    const selection = window.getSelection();
    const savedRange = selection && selection.rangeCount > 0 ? selection.getRangeAt(0).cloneRange() : null;
    const input = window.prompt("Link URL", "https://");
    if (input === null) return;
    const url = safeBlogExternalUrl(input);
    if (!url) {
      window.alert("Enter a valid http(s) or relative link.");
      return;
    }
    editor.focus();
    if (savedRange && selection) {
      selection.removeAllRanges();
      selection.addRange(savedRange);
    }
    document.execCommand("createLink", false, url);
    syncEditor();
  };

  return (
    <div className={`rounded-xl border border-[#d7e5df] bg-white transition-colors focus-within:border-[#1f6a58] ${minHeightClass}`}>
      <div className="flex items-center gap-1 rounded-t-xl border-b border-[#edf3f0] bg-[#fafcfb] px-3 py-1.5">
        {(["bold", "italic", "underline", "insertUnorderedList", "insertOrderedList"] as const).map((command) => (
          <button
            key={command}
            type="button"
            onMouseDown={(event) => {
              event.preventDefault();
              handleFormat(command);
            }}
            aria-label={command === "insertUnorderedList" ? "Bulleted list" : command === "insertOrderedList" ? "Numbered list" : `Format ${command}`}
            title={command === "insertUnorderedList" ? "Bulleted list" : command === "insertOrderedList" ? "Numbered list" : command.charAt(0).toUpperCase() + command.slice(1)}
            className="flex h-7 min-w-7 items-center justify-center rounded-lg px-1.5 text-xs font-bold text-[#175245] transition-colors hover:bg-[#eaf4ef] active:bg-[#d8ede3]"
          >
            {command === "bold" ? "B" : command === "italic" ? "I" : command === "underline" ? "U" : command === "insertUnorderedList" ? "•" : "1."}
          </button>
        ))}
        <button
          type="button"
          onMouseDown={(event) => {
            event.preventDefault();
            handleLink();
          }}
          aria-label="Insert link"
          title="Insert link"
          className="flex h-7 items-center justify-center rounded-lg px-2 text-xs font-bold text-[#175245] transition-colors hover:bg-[#eaf4ef] active:bg-[#d8ede3]"
        >
          Link
        </button>
      </div>
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        onBlur={() => {
          const selection = window.getSelection();
          if (selection && selection.rangeCount > 0) {
            lastRangeRef.current = selection.getRangeAt(0).cloneRange();
          }
        }}
        onInput={handleInput}
        data-placeholder={placeholder}
        className="relative min-h-[120px] px-3.5 py-3 text-sm text-[#06201c] outline-none empty:before:pointer-events-none empty:before:text-[#7f9d94] empty:before:content-[attr(data-placeholder)] [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
      />
    </div>
  );
}
