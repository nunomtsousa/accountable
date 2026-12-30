import type { InputHTMLAttributes, Ref, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

import { cn } from "@/lib/cn";

export const controlClass =
  "w-full rounded-control border border-[#C6D3D8] bg-page px-3 text-base text-midnight placeholder:text-muted transition-colors hover:border-[#9FB3BB] focus-visible:border-cerulean-solid focus-visible:bg-white focus-visible:outline-2 focus-visible:outline-cerulean-solid focus-visible:outline-offset-0 aria-[invalid=true]:border-raspberry-solid disabled:opacity-60";

export function Input({ className, ref, ...rest }: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  return <input ref={ref} className={cn(controlClass, "h-10", className)} {...rest} />;
}

export function Textarea({ className, ref, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { ref?: Ref<HTMLTextAreaElement> }) {
  return <textarea ref={ref} className={cn(controlClass, "min-h-24 resize-y py-2.5 leading-normal", className)} {...rest} />;
}

export function Select({ className, children, ref, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { ref?: Ref<HTMLSelectElement> }) {
  return (
    <select ref={ref} className={cn(controlClass, "h-10 appearance-none bg-[length:16px] bg-[right_12px_center] bg-no-repeat pr-9 select-chevron", className)} {...rest}>
      {children}
    </select>
  );
}
