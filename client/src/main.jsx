import React from "react";

import ReactDOM from "react-dom/client";

import {
  Toaster,
} from "react-hot-toast";

import App from "./App";

import "@fontsource-variable/geist";
import "@fontsource-variable/jetbrains-mono";
import "./index.css";

import AuthProvider from "./context/AuthContext";

ReactDOM.createRoot(
  document.getElementById(
    "root"
  )
).render(
  <React.StrictMode>

    <AuthProvider>

      {/* Toast Notifications */}
      <Toaster
        position="top-center"
        reverseOrder={false}
        gutter={12}
        toastOptions={{
          duration: 3000,

          style: {
            background: "var(--color-raised)",
            color: "var(--color-fg)",
            border: "1px solid var(--color-line-strong)",
            borderRadius: "8px",
            fontSize: "14px",
          },

          success: {
            iconTheme: {
              primary:
                "var(--color-success)",

              secondary:
                "var(--color-raised)",
            },
          },

          error: {
            iconTheme: {
              primary:
                "var(--color-danger)",

              secondary:
                "var(--color-canvas)",
            },
          },
        }}
      />

        <App />

    </AuthProvider>

  </React.StrictMode>
);