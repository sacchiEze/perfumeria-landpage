import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        secondary: "border-border bg-surface text-foreground",
        outline: "border-border text-foreground bg-transparent",
        stock: "border-[#1D5B43]/20 bg-[#EBF4F0] text-[#1D5B43]",
        preorder: "border-[#8A5A2B]/20 bg-[#FBF3E8] text-[#8A5A2B]",
        outofstock: "border-border bg-[#ECEAE6] text-[#6E6A66]",
        gold: "border-[#9A7848]/30 bg-[#FAF3E8] text-[#7D5E33]",
        destructive: "border-destructive/20 bg-destructive/10 text-destructive",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
