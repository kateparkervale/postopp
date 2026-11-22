"use client";

// A password field with a Show button, so anyone typing a password can check
// what they typed (Kate, 22 Nov 2026: every login we build has this). Drop-in
// for <input type="password">: every prop passes straight through to the input.
//
// The wrapper is a div on purpose. `.enter__field > span` and `.pd-field > span`
// style the label text, so a span wrapper would pick up the label's styling.

import { useState } from "react";

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">;

export function PasswordInput({ style, ...rest }: Props) {
  const [shown, setShown] = useState(false);
  return (
    <div style={{ position: "relative" }}>
      <input
        {...rest}
        type={shown ? "text" : "password"}
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        style={{ ...style, paddingRight: "4.75rem" }}
      />
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        aria-pressed={shown}
        aria-label={shown ? "Hide password" : "Show password"}
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          minWidth: 44,
          padding: "0 0.9rem",
          background: "transparent",
          border: "none",
          color: "inherit",
          font: "inherit",
          fontSize: "0.95rem",
          fontWeight: 600,
          textDecoration: "underline",
          textUnderlineOffset: "0.2em",
          cursor: "pointer",
        }}
      >
        {shown ? "Hide" : "Show"}
      </button>
    </div>
  );
}
