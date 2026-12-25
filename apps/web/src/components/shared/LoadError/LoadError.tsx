"use client";

import { useState } from "react";
import { PmButton } from "@/components/ui";

type LoadErrorProps = {
  message: string;
  onRetry: () => Promise<void>;
};

// Shown in place of a page that couldn't load.
export function LoadError({ message, onRetry }: LoadErrorProps) {
  const [isLoading, setIsLoading] = useState(false);

  async function handleRetry() {
    setIsLoading(true);
    await onRetry();
    setIsLoading(false);
  }

  return (
    <div role="alert" className="col-span-full grid justify-items-center gap-4 px-4 py-20 text-center">
      <p className="text-sm text-text-primary">{message}</p>
      <PmButton variant="outline" isPending={isLoading} onPress={handleRetry}>
        Try again
      </PmButton>
    </div>
  );
}
