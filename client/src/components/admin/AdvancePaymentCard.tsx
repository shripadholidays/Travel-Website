import { useEffect, useState } from "react";
import { Plus, Save, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { BalloonSpinner } from "@/components/brand/Brand";
import { useUpdateSiteSettings } from "@/hooks/use-settings";

type Value = { enabled: boolean; percents: number[] };

/**
 * Pay part now, the rest in cash: travellers pick one of these percentages at checkout, pay it
 * online, and the team collects the balance in cash on the trip (Bookings > Cash due).
 */
export function AdvancePaymentCard({ value }: { value?: Value }) {
    const update = useUpdateSiteSettings();
    const [enabled, setEnabled] = useState(true);
    const [percents, setPercents] = useState<number[]>([20, 25, 40]);
    const [draft, setDraft] = useState("");

    useEffect(() => {
        if (value) {
            setEnabled(!!value.enabled);
            setPercents([...(value.percents ?? [])].sort((a, b) => a - b));
        }
    }, [value]);

    const draftNum = Number(draft);
    const draftOk = draft.trim() !== "" && Number.isInteger(draftNum) && draftNum >= 5 && draftNum <= 90 && !percents.includes(draftNum) && percents.length < 5;
    const add = () => {
        if (!draftOk) return;
        setPercents((p) => [...p, draftNum].sort((a, b) => a - b));
        setDraft("");
    };
    const changed = !value || value.enabled !== enabled || JSON.stringify([...(value.percents ?? [])].sort((a, b) => a - b)) !== JSON.stringify(percents);
    const invalid = enabled && percents.length === 0;

    const save = async () => {
        try {
            await update.mutateAsync({ advancePayment: { enabled, percents } });
            toast.success(enabled ? "Advance payment options saved." : "Advance payment switched off. Travellers pay in full.");
        } catch (err) {
            toast.error((err as Error).message || "Failed to save");
        }
    };

    return (
        <Card>
            <CardHeader>
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <CardTitle>Advance payments</CardTitle>
                        <CardDescription className="mt-1.5">
                            Let travellers pay part of the trip online when they book, and the rest in cash during the trip, on the day it
                            starts. You'll find the bookings with cash still to collect under Bookings &gt; Cash due.
                        </CardDescription>
                    </div>
                    <Switch checked={enabled} onCheckedChange={setEnabled} aria-label="Offer advance payment" />
                </div>
            </CardHeader>
            <CardContent className="space-y-3">
                <p className="text-sm font-medium">Advance choices at checkout (% of the trip total paid online)</p>
                <div className="flex flex-wrap items-center gap-2">
                    {percents.map((p) => (
                        <span key={p} className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 py-1 pl-3 pr-1 text-sm font-semibold tabular-nums">
                            {p}%
                            <button type="button" onClick={() => setPercents((list) => list.filter((x) => x !== p))} aria-label={`Remove ${p}%`}
                                className="flex h-6 w-6 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200 hover:text-slate-800">
                                <X className="h-3.5 w-3.5" />
                            </button>
                        </span>
                    ))}
                    {percents.length < 5 && (
                        <form className="flex items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); add(); }}>
                            <Input type="number" inputMode="numeric" min={5} max={90} step={1} value={draft} onChange={(e) => setDraft(e.target.value)}
                                placeholder="e.g. 30" aria-label="New advance percentage" className="h-9 w-24" />
                            <Button type="submit" size="sm" variant="outline" disabled={!draftOk} className="gap-1"><Plus className="h-3.5 w-3.5" /> Add</Button>
                        </form>
                    )}
                </div>
                <p className={invalid ? "text-sm text-red-600" : "text-xs text-muted-foreground"}>
                    {invalid ? "Add at least one percentage, or switch advance payment off." : "Whole numbers from 5 to 90, up to 5 choices. Paying in full is always offered too."}
                </p>
            </CardContent>
            <CardFooter className="border-t px-6 py-4">
                <Button onClick={save} disabled={update.isPending || !changed || invalid} className="ml-auto gap-2 bg-brand-blue">
                    {update.isPending ? <BalloonSpinner /> : <Save className="h-4 w-4" />} Save advance payments
                </Button>
            </CardFooter>
        </Card>
    );
}
