import React, { useEffect, useRef, useState } from 'react';

interface NumericInputProps {
  id?: string;
  'aria-label'?: string;
  'data-testid'?: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  integer?: boolean;
  decimals?: number;
  disabled?: boolean;
  className?: string;
  onChange: (nextVal: number) => void;
}

function formatNumericDisplay(val: number, integer?: boolean, decimals = 2): string {
  if (!Number.isFinite(val)) return '0';
  if (integer) return String(Math.round(val));
  return String(Number(val.toFixed(decimals)));
}

export const NumericInput: React.FC<NumericInputProps> = ({
  id,
  'aria-label': ariaLabel,
  'data-testid': dataTestId,
  value,
  min,
  max,
  step,
  integer = false,
  decimals = 2,
  disabled = false,
  className = '',
  onChange,
}) => {
  const [text, setText] = useState<string>(() => formatNumericDisplay(value, integer, decimals));
  const focusedRef = useRef(false);

  useEffect(() => {
    if (!focusedRef.current) {
      setText(formatNumericDisplay(value, integer, decimals));
    }
  }, [value, integer, decimals]);

  const clampValue = (n: number): number => {
    let out = integer ? Math.round(n) : Number(n.toFixed(decimals));
    if (typeof min === 'number') out = Math.max(min, out);
    if (typeof max === 'number') out = Math.min(max, out);
    return out;
  };

  const commitText = (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || trimmed === '-' || trimmed === '.' || trimmed === '-.') {
      setText(formatNumericDisplay(value, integer, decimals));
      return;
    }
    const parsed = integer ? parseInt(trimmed, 10) : parseFloat(trimmed);
    if (!Number.isFinite(parsed)) {
      setText(formatNumericDisplay(value, integer, decimals));
      return;
    }
    const finalVal = clampValue(parsed);
    onChange(finalVal);
    setText(formatNumericDisplay(finalVal, integer, decimals));
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const allowNegative = min === undefined || min < 0;
    const pattern = integer
      ? allowNegative
        ? /^-?\d*$/
        : /^\d*$/
      : allowNegative
        ? /^-?\d*\.?\d*$/
        : /^\d*\.?\d*$/;

    if (!pattern.test(raw)) return;
    setText(raw);

    const trimmed = raw.trim();
    if (!trimmed || trimmed === '-' || trimmed === '.' || trimmed === '-.') return;
    if (!integer && trimmed.endsWith('.')) return;

    const parsed = integer ? parseInt(trimmed, 10) : parseFloat(trimmed);
    if (!Number.isFinite(parsed)) return;

    const inMin = min === undefined || parsed >= min;
    const inMax = max === undefined || parsed <= max;
    if (inMin && inMax) {
      onChange(integer ? Math.round(parsed) : Number(parsed.toFixed(decimals)));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitText(text);
      e.currentTarget.blur();
      return;
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const delta = step ?? (integer ? 1 : 0.1);
      const parsed = integer ? parseInt(text, 10) : parseFloat(text);
      const base = Number.isFinite(parsed) ? parsed : value;
      const next = clampValue(base + (e.key === 'ArrowUp' ? delta : -delta));
      onChange(next);
      setText(formatNumericDisplay(next, integer, decimals));
    }
  };

  return (
    <input
      id={id}
      aria-label={ariaLabel}
      data-testid={dataTestId}
      type="text"
      inputMode={integer ? 'numeric' : 'decimal'}
      disabled={disabled}
      value={text}
      onFocus={() => {
        focusedRef.current = true;
      }}
      onBlur={() => {
        focusedRef.current = false;
        commitText(text);
      }}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      className={className}
    />
  );
};
