import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

/** Full-size, uncropped view of one image, with its real pixel size and a link to the original. */
export function ImageViewer({ src, title, open, onOpenChange }: {
    src: string;
    title?: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const [size, setSize] = useState<{ w: number; h: number } | null>(null);
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-5xl w-[calc(100vw-2rem)] p-4 sm:p-6">
                <DialogTitle className="pr-8 truncate">{title || 'Image'}</DialogTitle>
                <DialogDescription className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span>{size ? `${size.w} × ${size.h} px` : 'Loading…'}</span>
                    <a href={src} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-brand-orange hover:underline">
                        Open original <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                </DialogDescription>
                <div className="mt-2 rounded-lg bg-slate-100 flex items-center justify-center overflow-hidden">
                    <img
                        src={src}
                        alt={title || ''}
                        className="max-h-[75vh] w-auto max-w-full object-contain"
                        onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
                    />
                </div>
            </DialogContent>
        </Dialog>
    );
}

/** A small admin-list thumbnail that opens the full image when clicked. */
export function ImageThumb({ src, title, className }: { src: string; title?: string; className?: string }) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <button
                type="button"
                onClick={(e) => { e.stopPropagation(); setOpen(true); }}
                aria-label={`View full image${title ? ` of ${title}` : ''}`}
                className={cn('shrink-0 overflow-hidden bg-slate-100 cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/40', className)}
            >
                <img src={src} alt="" className="w-full h-full object-cover" />
            </button>
            {open && <ImageViewer src={src} title={title} open={open} onOpenChange={setOpen} />}
        </>
    );
}
