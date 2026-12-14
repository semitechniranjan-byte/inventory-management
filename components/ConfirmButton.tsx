"use client";

/** Submit button that asks "are you sure?" first. Use inside a <form action={...}>. */
export default function ConfirmButton({
  message, className, children, title, disabled,
}: { message: string; className?: string; children: React.ReactNode; title?: string; disabled?: boolean }) {
  return (
    <button
      type="submit"
      className={className}
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
