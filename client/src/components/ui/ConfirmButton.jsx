import { useState } from "react";

// For actions that can't be undone: the first press asks, the second does it.
function ConfirmButton({ onConfirm, label, children, className = "btn btn-danger", ...props }) {
  const [asking, setAsking] = useState(false);

  return (
    <button
      type="button"
      onClick={() => {
        if (!asking) return setAsking(true);
        setAsking(false);
        onConfirm();
      }}
      onBlur={() => setAsking(false)}
      aria-label={label}
      className={className}
      {...props}
    >
      {asking ? "Sure?" : children}
    </button>
  );
}

export default ConfirmButton;
