import { cn } from '@/utils/cn';
import { Loader2 } from 'lucide-react';
import { ButtonHTMLAttributes, cloneElement, forwardRef, isValidElement } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive' | 'link';
  size?: 'default' | 'sm' | 'lg' | 'xs' | 'icon';
  loading?: boolean;
  asChild?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'default',
      loading,
      disabled,
      children,
      asChild,
      ...props
    },
    ref
  ) => {
    const variants = {
      primary: 'bg-primary text-primary-foreground hover:bg-primary/90 active:bg-primary-dark',
      secondary:
        'bg-secondary text-secondary-foreground hover:bg-secondary/80 active:bg-secondary-light',
      outline: 'border border-border bg-background hover:bg-muted active:bg-muted',
      ghost: 'hover:bg-muted active:bg-muted',
      destructive:
        'bg-destructive text-destructive-foreground hover:bg-destructive/90 active:bg-destructive',
      link: 'text-primary underline-offset-4 hover:underline',
    };

    const sizes = {
      default: 'h-[40px] px-4 py-2 text-body-md',
      sm: 'h-[32px] px-3 text-body-sm',
      lg: 'h-[48px] px-6 text-body-lg',
      xs: 'h-[24px] px-2 text-caption',
      icon: 'h-[40px] w-[40px] p-0',
    };

    const buttonClassName = cn(
      'inline-flex items-center justify-center gap-2 rounded-md font-medium transition-all duration-fast',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
      'disabled:pointer-events-none disabled:opacity-50',
      variants[variant],
      sizes[size],
      className
    );

    if (asChild) {
      if (!isValidElement<{ className?: string; 'aria-busy'?: boolean }>(children)) {
        throw new Error('Button with asChild requires a single React element child.');
      }

      return cloneElement(children, {
        className: cn(children.props.className, buttonClassName),
        'aria-busy': loading || undefined,
      });
    }

    return (
      <button
        ref={ref}
        className={buttonClassName}
        disabled={disabled || loading}
        aria-busy={loading}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
