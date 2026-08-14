import type { InputHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
}

export function Input({ label, error, className, id, ...props }: InputProps) {
  const inputId = id || label?.toLowerCase().replace(/\s/g, '-')

  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label htmlFor={inputId} className="text-xs font-semibold uppercase text-gray-700 dark:text-gray-300">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={cn(
          'rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900',
          'focus:border-brand-600 focus:outline-none dark:border-[#262626] dark:bg-[#141414] dark:text-white',
          'placeholder:text-gray-400 placeholder:text-xs',
          error && 'border-red-500',
          className
        )}
        {...props}
      />
      {error && <span className="text-[10px] text-red-500">{error}</span>}
    </div>
  )
}
