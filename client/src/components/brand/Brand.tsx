import { useId, useMemo } from "react";
import { cn } from "@/lib/utils";
import { balloonSvg, logoSvg } from "./art";

const useSvgId = (prefix: string) => prefix + useId().replace(/[^a-zA-Z0-9]/g, "");

/**
 * The Plan Your Tours logo (static). Size it with a height class (h-9 …); the width follows.
 * Colour comes from the text colour: text-brand-blue on light, text-white on dark or photos.
 */
export const BrandLogo = ({ className, title }: { className?: string; title?: string }) => {
    const id = useSvgId("lg");
    const html = useMemo(() => logoSvg(id, { className: "h-full w-auto block overflow-visible", title }), [id, title]);
    return <span className={cn("brand-logo inline-block", className)} dangerouslySetInnerHTML={{ __html: html }} />;
};

export type MascotMotion = "float" | "rise" | "drift" | "none";

interface MascotProps {
    /** Height in px */
    size?: number;
    /**
     * float: gentle bobbing (loading)
     * rise:  floats up into view once, then bobs (success, sent, done)
     * drift: slow sway (404, empty states)
     */
    motion?: MascotMotion;
    /** Write PYT across the balloon */
    label?: boolean;
    /** One colour (the text colour), for use on coloured buttons */
    mono?: boolean;
    /** Fuller drawing for small sizes: no panel lines, larger PYT */
    solid?: boolean;
    className?: string;
}

/** The hot air balloon mascot. Ropes and basket follow the text colour. */
export const Mascot = ({ size = 56, motion = "float", label = false, mono = false, solid = false, className }: MascotProps) => {
    const id = useSvgId("ms");
    const html = useMemo(() => balloonSvg(id, { label, mono, solid, className: "block h-full w-auto overflow-visible" }), [id, label, mono, solid]);
    return (
        <span
            aria-hidden="true"
            className={cn("mascot block shrink-0", !mono && "text-brand-blue", motion !== "none" && `mascot-${motion}`, className)}
            style={{ height: size, width: (size * 104) / 132 }}
            dangerouslySetInnerHTML={{ __html: html }}
        />
    );
};

/** Busy indicator inside a button while a form sends: a small balloon in the button's text colour. */
export const BalloonSpinner = ({ className }: { className?: string }) => (
    <Mascot size={18} motion="float" mono className={cn("inline-block align-[-3px]", className)} />
);
