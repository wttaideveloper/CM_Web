"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import type { ProductOrder } from "../../types/product-order.types";
import { orderActions, orderNumber, type OrderAction } from "./product-order-ui";
import type { ProductOrderActions } from "./ProductOrdersTable";

/** Props for the contextual three-dots action menu rendered in each order row. */
export interface ProductOrderActionsMenuProps {
  order: ProductOrder;
  readOnly?: boolean;
  busy?: boolean;
  actions: ProductOrderActions;
}

type MenuPosition = { top: number; left: number };

function MoreVerticalIcon() { return <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none"><path d="M12 5v.01M12 12v.01M12 19v.01" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>; }

/**
 * Groups a row's lifecycle actions behind a single trigger. The menu is portalled with fixed
 * coordinates because the orders table is horizontally scrollable and would clip an absolute menu.
 */
export function ProductOrderActionsMenu({
  order,
  readOnly = false,
  busy = false,
  actions,
}: ProductOrderActionsMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<MenuPosition | null>(null);

  const menuRootRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const pipelineActions = orderActions(order.status);
  const regularActions = pipelineActions.filter((action) => action.kind !== "cancel");
  const cancelAction = pipelineActions.find((action) => action.kind === "cancel");
  const isCancellationRequested = order.status === "cancellation_requested";

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!menuRootRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setMenuPosition(null);
      return;
    }

    const updatePosition = () => {
      const trigger = triggerRef.current;
      const menu = menuRef.current;
      if (!trigger || !menu) return;

      const margin = 12;
      const gap = 6;
      const triggerRect = trigger.getBoundingClientRect();
      const menuRect = menu.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      const alignedLeft = triggerRect.right - menuRect.width;
      const left = Math.max(margin, Math.min(alignedLeft, viewportWidth - menuRect.width - margin));
      const below = triggerRect.bottom + gap;
      const above = triggerRect.top - menuRect.height - gap;
      const top = below + menuRect.height <= viewportHeight - margin || above < margin ? below : above;

      setMenuPosition({ top, left });
    };

    const frameId = window.requestAnimationFrame(updatePosition);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [isOpen]);

  const handleMenuArrowKeys = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])'));
    const currentIndex = items.findIndex((item) => item === document.activeElement);
    const nextIndex =
      event.key === "ArrowDown"
        ? (currentIndex + 1 + items.length) % items.length
        : (currentIndex - 1 + items.length) % items.length;
    items[nextIndex]?.focus();
    event.preventDefault();
  };

  const executePipelineAction = (action: OrderAction) => {
    setIsOpen(false);
    if (action.kind === "ship") actions.onShip(order);
    else if (action.kind === "cancel") actions.onCancel(order);
    else if (action.status) actions.onAdvance(order, action.status);
  };

  const menuLabel = `Order actions for ${orderNumber(order)}`;

  return (
    <div ref={menuRootRef} className="relative inline-flex items-center justify-end">
      <button
        ref={triggerRef}
        type="button"
        disabled={busy}
        aria-label={menuLabel}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((current) => !current)}
        onKeyDown={(event) => openMenuWithKeyboard(event, menuRef, setIsOpen)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#d7e5df] text-[#52736a] outline-none transition hover:bg-[#f4faf7] hover:text-[#1f6a58] focus-visible:ring-2 focus-visible:ring-[#1f6a58] disabled:opacity-50"
      >
        <MoreVerticalIcon />
      </button>

      {isOpen && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={menuRef}
              role="menu"
              aria-label={menuLabel}
              onKeyDown={handleMenuArrowKeys}
              className="fixed z-[100] min-w-44 rounded-xl border border-[#e1ebe6] bg-white p-1.5 shadow-xl"
              style={menuPosition ? { top: menuPosition.top, left: menuPosition.left } : { top: 0, left: 0, visibility: "hidden" }}
            >
              <button
                role="menuitem"
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  actions.onView(order);
                }}
                className="flex w-full items-center rounded-lg px-3 py-2 text-left text-sm font-semibold text-[#06201c] outline-none transition hover:bg-[#f4faf7] focus-visible:bg-[#f4faf7]"
              >
                View details
              </button>

              {!readOnly && regularActions.length > 0 ? (
                <>
                  <div role="separator" className="my-1 border-t border-[#edf3f0]" />
                  {regularActions.map((action) => (
                    <button
                      key={action.label}
                      role="menuitem"
                      type="button"
                      disabled={busy}
                      onClick={() => executePipelineAction(action)}
                      className="flex w-full items-center rounded-lg px-3 py-2 text-left text-sm font-semibold text-[#1f6a58] outline-none transition hover:bg-[#f4faf7] focus-visible:bg-[#f4faf7] disabled:opacity-50"
                    >
                      {action.label}
                    </button>
                  ))}
                </>
              ) : null}

              {!readOnly && isCancellationRequested ? (
                <>
                  <div role="separator" className="my-1 border-t border-[#edf3f0]" />
                  <button
                    role="menuitem"
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setIsOpen(false);
                      actions.onApproveCancel(order);
                    }}
                    className="flex w-full items-center rounded-lg px-3 py-2 text-left text-sm font-semibold text-[#1f6a58] outline-none transition hover:bg-[#f4faf7] focus-visible:bg-[#f4faf7] disabled:opacity-50"
                  >
                    Approve Cancel
                  </button>
                  <button
                    role="menuitem"
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setIsOpen(false);
                      actions.onRejectCancel(order);
                    }}
                    className="flex w-full items-center rounded-lg px-3 py-2 text-left text-sm font-semibold text-[#b42318] outline-none transition hover:bg-[#fff7f6] focus-visible:bg-[#fff7f6] disabled:opacity-50"
                  >
                    Reject Cancellation
                  </button>
                </>
              ) : null}

              {!readOnly && cancelAction ? (
                <>
                  <div role="separator" className="my-1 border-t border-[#f3d5d1]" />
                  <button
                    role="menuitem"
                    type="button"
                    disabled={busy}
                    onClick={() => executePipelineAction(cancelAction)}
                    className="flex w-full items-center rounded-lg px-3 py-2 text-left text-sm font-semibold text-[#b42318] outline-none transition hover:bg-[#fff7f6] focus-visible:bg-[#fff7f6] disabled:opacity-50"
                  >
                    Cancel order
                  </button>
                </>
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

/** Opens the menu from the trigger with the keyboard and focuses the first or last item. */
function openMenuWithKeyboard(
  event: React.KeyboardEvent<HTMLButtonElement>,
  menuRef: React.RefObject<HTMLDivElement | null>,
  setIsOpen: React.Dispatch<React.SetStateAction<boolean>>,
) {
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  setIsOpen(true);
  window.requestAnimationFrame(() => {
    const items = menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not([disabled])');
    const target = event.key === "ArrowDown" ? items?.[0] : items?.[items.length - 1];
    target?.focus();
  });
  event.preventDefault();
}
