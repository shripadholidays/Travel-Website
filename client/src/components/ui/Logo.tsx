import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { BrandLogo, Mascot } from "@/components/brand/Brand";

/**
 * Site logo linking home. light: white letters, for dark or photo backgrounds.
 * iconOnPhones: the PYT balloon instead of the wide logo on small screens.
 */
export const Logo = ({ className, light = false, iconOnPhones = false }: { className?: string; light?: boolean; iconOnPhones?: boolean }) => {
    const colour = light ? "text-white" : "text-brand-blue";
    return (
        <Link to="/" aria-label="Plan Your Tours" className={cn("flex items-center group", className)}>
            {iconOnPhones && <Mascot size={64} motion="none" label solid className={cn("-my-2.5 md:hidden transition-colors", colour)} />}
            {/* Nudged up so the letters, not the route above them, line up with the menu */}
            <BrandLogo className={cn("h-11 sm:h-12 relative -top-[8.5px] transition-colors", iconOnPhones && "hidden md:inline-block", colour)} />
        </Link>
    );
};
