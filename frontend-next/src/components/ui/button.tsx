import { cn } from "@/lib/utils";
import { forwardRef } from "react";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "ghost" | "outline" | "secondary";
  size?: "sm" | "default" | "lg" | "icon";
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", ...props }, ref) => (
    <button
      ref={ref}
      className={cn(
        "inline-flex items-center justify-center rounded-lg font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none",
        {
          "bg-primary text-primary-foreground hover:opacity-90": variant === "default",
          "hover:bg-muted text-muted-foreground hover:text-foreground": variant === "ghost",
          "border border-border hover:bg-muted": variant === "outline",
          "bg-muted text-muted-foreground hover:bg-accent": variant === "secondary",
        },
        {
          "h-8 px-3 text-sm": size === "sm",
          "h-9 px-4 text-sm": size === "default",
          "h-11 px-6": size === "lg",
          "h-8 w-8": size === "icon",
        },
        className
      )}
      {...props}
    />
  )
);
Button.displayName = "Button";
