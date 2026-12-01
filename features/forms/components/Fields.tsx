import type { ReactNode } from "react";

import { fieldClass } from "@/lib/ui";

interface BaseProps {
  label: string;
  name: string;
  error?: string;
  hint?: string;
}

function FieldShell({
  label,
  name,
  error,
  hint,
  children,
}: BaseProps & { children: ReactNode }) {
  return (
    <div>
      <label htmlFor={name} className="text-sm font-bold">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-ink-soft mt-1 text-xs">{hint}</p>}
      {error && (
        <p
          id={`${name}-error`}
          role="alert"
          className="mt-1 text-sm font-semibold text-red-500"
        >
          {error}
        </p>
      )}
    </div>
  );
}

const a11y = (name: string, error?: string) => ({
  "aria-invalid": error ? true : undefined,
  "aria-describedby": error ? `${name}-error` : undefined,
});

export function TextField({
  type = "text",
  defaultValue,
  placeholder,
  required,
  autoComplete,
  ...base
}: BaseProps & {
  type?: string;
  defaultValue?: string;
  placeholder?: string;
  required?: boolean;
  autoComplete?: string;
}) {
  return (
    <FieldShell {...base}>
      <input
        id={base.name}
        name={base.name}
        type={type}
        defaultValue={defaultValue}
        placeholder={placeholder}
        required={required}
        autoComplete={autoComplete}
        className={fieldClass}
        {...a11y(base.name, base.error)}
      />
    </FieldShell>
  );
}

export function TextAreaField({
  defaultValue,
  placeholder,
  rows = 3,
  ...base
}: BaseProps & { defaultValue?: string; placeholder?: string; rows?: number }) {
  return (
    <FieldShell {...base}>
      <textarea
        id={base.name}
        name={base.name}
        rows={rows}
        defaultValue={defaultValue}
        placeholder={placeholder}
        className={fieldClass}
        {...a11y(base.name, base.error)}
      />
    </FieldShell>
  );
}

export function SelectField({
  options,
  defaultValue,
  ...base
}: BaseProps & { options: { value: string; label: string }[]; defaultValue?: string }) {
  return (
    <FieldShell {...base}>
      <select
        id={base.name}
        name={base.name}
        defaultValue={defaultValue}
        className={fieldClass}
        {...a11y(base.name, base.error)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export function CheckboxField({
  name,
  label,
  hint,
  defaultChecked,
}: {
  name: string;
  label: string;
  hint?: string;
  defaultChecked?: boolean;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        className="mt-1 size-5 shrink-0 accent-[var(--color-brand)]"
      />
      <span>
        <span className="text-sm font-bold">{label}</span>
        {hint && <span className="text-ink-soft block text-xs">{hint}</span>}
      </span>
    </label>
  );
}
