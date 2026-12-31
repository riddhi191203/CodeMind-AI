import React from "react";

import ReactDOM from "react-dom/client";

import {
  Toaster,
} from "react-hot-toast";

import {
  AnimatePresence,
} from "framer-motion";

import App from "./App";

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
            border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: "12px",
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

      {/* Page Animation Wrapper */}
      <AnimatePresence
        mode="wait"
      >

        <App />

      </AnimatePresence>

    </AuthProvider>

  </React.StrictMode>
);