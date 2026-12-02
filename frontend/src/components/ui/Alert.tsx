import { cn } from '@/utils/cn';
import { X } from 'lucide-react';

interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'destructive' | 'success' | 'warning' | 'info';
  onClose?: () => void;
}

export function Alert({ className, variant = 'default', onClose, children, ...props }: AlertProps) {
  const variants = {
    default: 'border-border bg-muted text-gray-900 dark:text-gray-100',
    destructive:
      'border-destructive/50 bg-destructive/10 text-destructive dark:bg-destructive/20 dark:border-destructive/40',
    success:
      'border-success/50 bg-success/10 text-success dark:bg-success/20 dark:border-success/40',
    warning:
      'border-warning/50 bg-warning/10 text-warning dark:bg-warning/20 dark:border-warning/40',
    info: 'border-info/50 bg-info/10 text-info dark:bg-info/20 dark:border-info/40',
  };

  return (
    <div
      className={cn(
        'relative w-full rounded-lg border p-4 [&>svg~*]:pl-7 [&>svg+div]:translate-y-[-3px] [&>svg]:absolute [&>svg]:left-4 [&>svg]:top-4 [&>svg]:text-gray-900 dark:[&>svg]:text-gray-100',
        variants[variant],
        className
      )}
      role="alert"
      {...props}
    >
      {onClose && (
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-sm opacity-70 hover:opacity-100 focus:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring"
          aria-label="Fermer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
      <div className="grid gap-1 [&>svg+div]:translate-y-[-3px]">{children}</div>
    </div>
  );
}

export function AlertTitle({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <h5 className={cn('mb-1 font-medium leading-none tracking-tight', className)}>{children}</h5>
  );
}

export function AlertDescription({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={cn('text-sm [&_p]:leading-relaxed', className)}>{children}</div>;
}
