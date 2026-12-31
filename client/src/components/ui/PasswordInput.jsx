import { useId, useState } from "react";
import { Check, Circle, Eye, EyeOff } from "lucide-react";

import { passwordRules } from "../../utils/password";

const strengthColors = ["var(--color-danger)", "var(--color-danger)", "var(--color-danger)", "var(--color-warning)", "var(--color-warning)", "var(--color-success)"];

function PasswordInput({ label, value, onChange, showRules = false, ...props }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const passed = passwordRules.filter(([, test]) => test(value)).length;

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-300">{label}</label>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="field pr-11"
          required
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-500 hover:text-slate-200"
        >
          {visible ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>

      {showRules && value && (
        <div className="mt-2">
          <div className="flex gap-1" aria-hidden="true">
            {passwordRules.map(([rule], index) => (
              <span
                key={rule}
                className="h-1 flex-1 rounded-full bg-white/10"
                style={index < passed ? { background: strengthColors[passed] } : undefined}
              />
            ))}
          </div>
          <ul className="mt-2 grid gap-1 text-xs sm:grid-cols-2">
            {passwordRules.map(([rule, test]) => {
              const ok = test(value);
              return (
                <li key={rule} className={`flex items-center gap-1.5 ${ok ? "text-emerald-300" : "text-slate-500"}`}>
                  {ok ? <Check size={12} /> : <Circle size={12} />}
                  {rule}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

export default PasswordInput;
