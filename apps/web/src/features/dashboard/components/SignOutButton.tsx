"use client";

import { useState } from "react";
import { logOut } from "@/api/authApi";
import { ErrorText } from "@/components/shared/ErrorText";
import { PmButton } from "@/components/ui";
import { ROUTES } from "@/lib/routes";

export function SignOutButton() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSignOut() {
    if (!window.confirm("Sign out? Changes you haven't saved will be lost.")) return;

    setIsLoading(true);
    setError("");
    try {
      await logOut();
      // A full page load clears this account's data from memory.
      window.location.replace(ROUTES.home);
    } catch {
      setError("Couldn't sign out. Please try again.");
      setIsLoading(false);
    }
  }

  return (
    <div>
      {error && <ErrorText announce>{error}</ErrorText>}
      <PmButton variant="outline" isPending={isLoading} onPress={handleSignOut} className="w-full">
        Sign out
      </PmButton>
    </div>
  );
}
