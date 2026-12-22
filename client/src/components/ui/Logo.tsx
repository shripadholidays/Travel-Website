import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { BrandLogo } from "@/components/brand/Brand";

/** Site logo linking home. light: white letters, for dark or photo backgrounds. */
export const Logo = ({ className, light = false }: { className?: string; light?: boolean }) => {
    return (
        <Link to="/" aria-label="Plan Your Tours, home" className={cn("flex items-center group", className)}>
            {/* Nudged up so the letters, not the route above them, line up with the menu */}
            <BrandLogo className={cn("h-11 sm:h-12 relative -top-[8.5px] transition-colors", light ? "text-white" : "text-brand-blue")} />
        </Link>
    );
};
