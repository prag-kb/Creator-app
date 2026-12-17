"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { PmButton, PmInput, PmLabel, PmTextField } from "@/components/ui";
import { useFetch } from "@/hooks/useFetch";
import { ROUTES } from "@/lib/routes";
import { primaryButtonClass } from "@/styles/classes";
import { saveProfile } from "../api/onboardingApi";
import {
  NAME_MAX_LENGTH,
  USERNAME_ALLOWED,
  USERNAME_MAX_LENGTH,
  profileFormSchema,
} from "../zSchema";
import { AvatarPicker } from "./AvatarPicker";

const labelClass = "text-xs leading-4 font-medium text-text-primary";
const inputClass = "mt-2 h-[52px] w-full px-3 text-base sm:text-sm";

/**
 * 3f — Profile Completion (Creator), PRO-001 default and Filled (Active).
 * Figma "Auth Card" at 440 wide. "Continue" enables once first name, last name and a valid
 * username are filled; the photo is optional in these frames.
 */
export function ProfileForm() {
  const router = useRouter();
  const [avatar, setAvatar] = useState<File | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [username, setUsername] = useState("");
  // Figma's crop frame shows only the crop card over the landing page, so this card hides meanwhile.
  const [isCropping, setIsCropping] = useState(false);
  const save = useFetch(saveProfile);
  // Stays true until 3g has rendered, so this card (and its loading button) never leaves a gap.
  const [isLeaving, startLeaving] = useTransition();

  const parsed = profileFormSchema.safeParse({ firstName, lastName, username });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.loading || isLeaving || !parsed.success) return;
    const result = await save.execute({ ...parsed.data, avatar });
    if (result.ok) startLeaving(() => router.push(ROUTES.onboardingWebsite));
  }

  return (
    <main
      className={`surface-card w-full max-w-[440px] px-6 pt-10 pb-8 sm:px-10 sm:pt-12 sm:pb-12 ${isCropping ? "invisible" : ""}`}
    >
      <header className="text-center">
        <h1 className="text-2xl leading-10 font-semibold text-text-primary">Complete your profile</h1>
        <p className="mt-4 text-[13px] leading-5 text-text-secondary">This is how fans will see you.</p>
      </header>

      <form noValidate onSubmit={handleSubmit}>
        <div className="mt-6 flex justify-center">
          <AvatarPicker onChange={setAvatar} onCroppingChange={setIsCropping} />
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <PmTextField
            name="firstName"
            value={firstName}
            onChange={setFirstName}
            className="flex min-w-0 flex-col gap-0"
          >
            <PmLabel className={labelClass}>First Name</PmLabel>
            <PmInput
              autoFocus
              autoComplete="given-name"
              maxLength={NAME_MAX_LENGTH}
              placeholder="First name"
              className={inputClass}
            />
          </PmTextField>
          <PmTextField
            name="lastName"
            value={lastName}
            onChange={setLastName}
            className="flex min-w-0 flex-col gap-0"
          >
            <PmLabel className={labelClass}>Last Name</PmLabel>
            <PmInput
              autoComplete="family-name"
              maxLength={NAME_MAX_LENGTH}
              placeholder="Last name"
              className={inputClass}
            />
          </PmTextField>
        </div>

        <PmTextField
          name="username"
          value={username}
          onChange={(value) => setUsername(value.toLowerCase().replace(USERNAME_ALLOWED, ""))}
          className="mt-6 flex flex-col gap-0"
        >
          <PmLabel className={labelClass}>Username</PmLabel>
          <PmInput
            autoComplete="username"
            maxLength={USERNAME_MAX_LENGTH}
            placeholder="Choose a username"
            className={inputClass}
          />
        </PmTextField>

        {/* Live preview of the creator's public link. */}
        <p aria-live="polite" className="mt-8 text-center text-xs leading-4 text-text-secondary">
          creators.app/{username || "username"}
        </p>

        <PmButton
          type="submit"
          fullWidth
          isDisabled={!parsed.success}
          isPending={save.loading || isLeaving}
          className={`mt-5 ${primaryButtonClass}`}
        >
          Continue
        </PmButton>
      </form>
    </main>
  );
}
