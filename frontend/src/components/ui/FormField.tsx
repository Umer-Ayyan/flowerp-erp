import { ReactNode } from 'react';

interface FormFieldProps {
  label: string;
  error?: string;
  required?: boolean;
  hint?: string;
  children: ReactNode;
}

export function FormField({ label, error, required, hint, children }: FormFieldProps) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-semibold text-gray-600 uppercase tracking-wide">
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-gray-400">{hint}</p>}
      {error && <p className="text-xs text-red-500 flex items-center gap-1">⚠ {error}</p>}
    </div>
  );
}

const inputCls = (error?: boolean) =>
  `w-full px-3 py-2.5 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#FF5A00]/30 focus:border-[#FF5A00] transition-all placeholder-gray-400 ${
    error ? 'border-red-400 bg-red-50' : 'border-gray-200 bg-white hover:border-gray-300'
  }`;

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> { error?: boolean; }
export function Input({ error, className = '', ...props }: InputProps) {
  return <input className={`${inputCls(error)} ${className}`} {...props} />;
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: boolean;
  options?: { value: string; label: string }[];
  placeholder?: string;
}
const CHEVRON_BG =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%239ca3af' stroke-width='2'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' d='M19 9l-7 7-7-7'/%3E%3C/svg%3E\")";

export function Select({ error, options, placeholder, className = '', children, ...props }: SelectProps) {
  // appearance-none drops the native OS select chrome; the inline background
  // renders a custom chevron so it stays consistent with the text inputs.
  return (
    <select
      className={`${inputCls(error)} ${className} appearance-none pr-9 cursor-pointer text-gray-900`}
      style={{
        backgroundImage: CHEVRON_BG,
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'right 0.75rem center',
        backgroundSize: '1rem',
      }}
      {...props}
    >
      {placeholder && <option value="">{placeholder}</option>}
      {options ? options.map(o => <option key={o.value} value={o.value}>{o.label}</option>) : children}
    </select>
  );
}

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> { error?: boolean; }
export function Textarea({ error, className = '', ...props }: TextareaProps) {
  return <textarea rows={3} className={`${inputCls(error)} resize-none ${className}`} {...props} />;
}
