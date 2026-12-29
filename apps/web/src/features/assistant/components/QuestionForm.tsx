"use client";

import { useState, type FormEvent } from "react";
import { QUESTION_MAX } from "@creatorapp/shared";
import { PaperPlaneTilt } from "@/components/icons";
import { useAssistant } from "./AssistantProvider";

export function QuestionForm() {
  const { mode, ask, isWaiting } = useAssistant();
  const [question, setQuestion] = useState("");
  const canSend = question.trim() !== "" && !isWaiting;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canSend) return;
    ask(question.trim());
    setQuestion("");
  }

  return (
    // The outline goes around the whole box, not only the input.
    <form
      onSubmit={handleSubmit}
      className="flex items-center gap-1.5 rounded-2xl border border-border-default bg-white p-1.5 has-[input:focus]:border-coral-dark has-[input:focus]:ring-1 has-[input:focus]:ring-coral-dark"
    >
      <input
        value={question}
        onChange={(event) => setQuestion(event.target.value)}
        maxLength={QUESTION_MAX}
        aria-label="Message to your AI assistant"
        placeholder={mode === "calendar" ? "Add a shoot on Friday at 3 PM" : "Ask about prices or policies"}
        className="h-12 min-w-0 flex-1 bg-transparent px-3 outline-none placeholder:text-text-placeholder"
      />
      <button
        type="submit"
        disabled={!canSend}
        aria-label="Send"
        className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-action-dark text-white disabled:cursor-default disabled:bg-surface-disabled disabled:text-text-tertiary"
      >
        <PaperPlaneTilt className="size-[18px]" />
      </button>
    </form>
  );
}
