import { useState } from "react";
import type { BookingsOverview } from "@creatorapp/shared";
import { resetDemo } from "@/api/bookingsApi";
import { ErrorText } from "@/components/shared/ErrorText";
import { Button } from "@/components/ui";

export function ResetDemoButton({ onReset }: { onReset: (overview: BookingsOverview) => void }) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleReset() {
    if (!window.confirm("Reset the demo? Your events are deleted, and your bookings are replaced with new sample ones.")) return;

    setIsLoading(true);
    setError("");
    try {
      onReset(await resetDemo());
    } catch {
      setError("Couldn't reset the demo. Please try again.");
    }
    setIsLoading(false);
  }

  return (
    <div>
      <Button
        variant="outline"
        isPending={isLoading}
        onPress={handleReset}
        className="h-10 rounded-[10px] px-[18px] text-sm font-semibold md:h-10"
      >
        Reset demo
      </Button>
      {error && <ErrorText announce>{error}</ErrorText>}
    </div>
  );
}
