"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import type { AgentReply, DocumentAnswer, UndoResult } from "@creatorapp/shared";
import { askAgent } from "@/api/agentApi";
import { askDocuments } from "@/api/documentsApi";
import { Sparkle } from "@/components/icons";
import { Button } from "@/components/ui";
import { announceCalendarChange } from "@/lib/calendarChanged";
import { errorMessage } from "@/lib/errorMessage";
import { ChatPanel } from "./ChatPanel";

// "calendar" talks to the agent, and "documents" answers from the PDFs.
export type ChatMode = "calendar" | "documents";

// While we wait, a message has no reply, no answer and no error.
export type ChatMessage = {
  id: string;
  mode: ChatMode;
  question: string;
  error?: string;
  answer?: DocumentAnswer;
  reply?: AgentReply;
  undone?: UndoResult; // set after the creator pressed Undo
  decisions?: Record<string, "yes" | "no">; // what the creator pressed, by the id of the event or call
};

type Assistant = {
  mode: ChatMode;
  setMode: (mode: ChatMode) => void;
  messages: ChatMessage[]; // only those of the current mode
  isWaiting: boolean;
  ask: (question: string) => void;
  updateMessage: (id: string, changes: Partial<ChatMessage>) => void;
};

const AssistantContext = createContext<Assistant | null>(null);

// Lets any page inside the provider use the chat.
export function useAssistant() {
  const assistant = useContext(AssistantContext);
  if (!assistant) throw new Error("useAssistant needs an AssistantProvider above it");
  return assistant;
}

// Holds the chat, so it stays when you change pages. A refresh clears it.
export function AssistantProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<ChatMode>("calendar");
  const [allMessages, setAllMessages] = useState<ChatMessage[]>([]);
  const [isWaiting, setIsWaiting] = useState(false);
  const messages = allMessages.filter((message) => message.mode === mode);

  function updateMessage(id: string, changes: Partial<ChatMessage>) {
    setAllMessages((all) => all.map((message) => (message.id === id ? { ...message, ...changes } : message)));
  }

  async function ask(question: string) {
    setIsOpen(true);
    if (isWaiting) return;

    const id = crypto.randomUUID();
    const previous = messages.findLast((message) => !message.error);
    // A retry replaces the failed question.
    setAllMessages((all) => [
      ...all.filter((message) => message.mode !== mode || !message.error),
      { id, mode, question },
    ]);
    setIsWaiting(true);
    try {
      if (mode === "documents") {
        updateMessage(id, { answer: await askDocuments({ question, previousQuestion: previous?.question }) });
      } else {
        updateMessage(id, { reply: await askAgent({ message: question, previous: toTurn(previous) }) });
        announceCalendarChange();
      }
    } catch (err) {
      updateMessage(id, { error: mode === "calendar" ? calendarError(err) : errorMessage(err) });
      announceCalendarChange();
    }
    setIsWaiting(false);
  }

  return (
    <AssistantContext value={{ mode, setMode, messages, isWaiting, ask, updateMessage }}>
      {children}
      <Button
        onPress={() => setIsOpen(true)}
        className="fixed right-4 bottom-4 z-30 h-12 gap-2 rounded-full px-5 text-sm font-semibold shadow-[0_8px_24px_rgb(0_0_0/0.18)] sm:right-6 sm:bottom-6 md:h-12 [--button-bg:var(--color-coral-dark)] [--button-bg-hover:var(--color-coral-dark)] [--button-fg:white]"
      >
        <Sparkle className="size-4" />
        Ask AI
      </Button>
      <ChatPanel isOpen={isOpen} onOpenChange={setIsOpen} />
    </AssistantContext>
  );
}

// With these errors the agent changed nothing, so it is safe to try again.
const NOTHING_CHANGED = ["AI_UNAVAILABLE", "DAILY_LIMIT", "RATE_LIMITED", "VALIDATION_FAILED"];

// After any other error, such as a lost connection, a change may already be saved.
function calendarError(err: unknown) {
  const isSafe = NOTHING_CHANGED.includes((err as Error).message);
  return isSafe
    ? errorMessage(err)
    : `${errorMessage(err)} Check your calendar first, because a change may be saved already.`;
}

// The turn before gives an answer such as "at 3 PM" its meaning. One that was undone would only confuse the agent.
function toTurn(message?: ChatMessage) {
  if (!message?.reply || message.undone) return undefined;
  return { message: message.question, reply: message.reply.reply.slice(0, 2000) };
}
