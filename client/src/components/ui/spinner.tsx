import { cn } from "@/lib/utils"
import { Mascot } from "@/components/brand/Brand"

interface SpinnerProps {
    className?: string
    /** Optional label rendered beneath the balloon. */
    label?: string
    /** Centers the balloon in a padded flex column. */
    center?: boolean
    /** Balloon height in px */
    size?: number
}

/** Loading indicator for pages and sections: the balloon mascot, bobbing gently. */
export const Spinner = ({ className, label, center, size = 52 }: SpinnerProps) => {
    return (
        <div
            role="status"
            aria-live="polite"
            className={cn("flex flex-col items-center justify-center gap-3", center && "py-20", className)}
        >
            <Mascot size={size} motion="float" />
            {label && <p className="text-sm text-muted-foreground">{label}</p>}
            <span className="sr-only">{label || "Loading"}</span>
        </div>
    )
}
