import { cn } from '@/lib/utils';

function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn('rounded-md', className)}
      {...props}
    />
  );
}

function SkeletonCircle({ className, ...props }: React.ComponentProps<'div'>) {
  return <Skeleton className={cn('shrink-0 rounded-full', className)} {...props} />;
}

function SkeletonText({
  widths = ['w-full', 'w-3/4'],
  className,
}: {
  widths?: readonly string[];
  className?: string;
}) {
  return (
    <div aria-hidden="true" className={cn('grid min-w-0 gap-1.5', className)}>
      {widths.map((width, index) => (
        <Skeleton key={index} className={cn('h-2.5', width)} />
      ))}
    </div>
  );
}

export { Skeleton, Skeleton as SkeletonBlock, SkeletonCircle, SkeletonText };
