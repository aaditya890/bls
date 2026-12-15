import {
  useRef,
  useEffect,
  type ReactNode,
  type KeyboardEventHandler,
} from "react";

export function Dialog({
  id,
  label,
  children,
  open = true,
  close,
  onSwipe,
  onKeyDown,
}: {
  id: string;
  label: string;
  children: ReactNode;
  open?: boolean;
  close: () => void;
  onSwipe?: (direction: number) => void;
  onKeyDown?: KeyboardEventHandler<HTMLDialogElement>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const start = useRef<React.Touch | null>(null);
  useEffect(() => {
    const dialog = ref.current!;
    if (open) {
      dialog.showModal();
      dialog.scrollTop = 0;
    } else dialog.close();
    return () => dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      id={id}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target !== e.currentTarget || !e.detail) return;
        const { left, right, top, bottom } =
          e.currentTarget.getBoundingClientRect();
        if (
          e.clientX < left ||
          e.clientX > right ||
          e.clientY < top ||
          e.clientY > bottom
        )
          close();
      }}
      onKeyDown={onKeyDown}
      onTouchStart={(e) => {
        start.current = e.touches.length === 1 ? e.touches[0] : null;
      }}
      onTouchEnd={(e) => {
        if (!start.current) return;
        const dx = e.changedTouches[0].clientX - start.current.clientX;
        const dy = e.changedTouches[0].clientY - start.current.clientY;
        start.current = null;
        if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4)
          onSwipe?.(Math.sign(dx));
      }}
    >
      {children}
    </dialog>
  );
}
