"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import type { DocumentAnswer } from "@creatorapp/shared";
import { askDocuments } from "@/api/documentsApi";
import { Sparkle } from "@/components/icons";
import { Button } from "@/components/ui";
import { errorMessage } from "@/lib/errorMessage";
import { ChatPanel } from "./ChatPanel";

// While we wait, a message has no answer and no error.
export type ChatMessage = { question: string; answer?: DocumentAnswer; error?: string };

type Assistant = { ask: (question: string) => void; isWaiting: boolean };

const AssistantContext = createContext<Assistant | null>(null);

// Lets any page inside the provider ask a question in the chat panel.
export function useAssistant() {
  const assistant = useContext(AssistantContext);
  if (!assistant) throw new Error("useAssistant needs an AssistantProvider above it");
  return assistant;
}

// Holds the chat, so it stays when you change pages. A refresh clears it.
export function AssistantProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isWaiting, setIsWaiting] = useState(false);

  async function ask(question: string) {
    setIsOpen(true);
    if (isWaiting) return;

    const earlier = messages.filter((message) => !message.error); // a retry replaces the failed question
    setMessages([...earlier, { question }]);
    setIsWaiting(true);
    try {
      const answer = await askDocuments({ question, previousQuestion: earlier.at(-1)?.question });
      setMessages([...earlier, { question, answer }]);
    } catch (err) {
      setMessages([...earlier, { question, error: errorMessage(err) }]);
    }
    setIsWaiting(false);
  }

  return (
    <AssistantContext value={{ ask, isWaiting }}>
      {children}
      <Button
        onPress={() => setIsOpen(true)}
        className="fixed right-4 bottom-4 z-30 h-12 gap-2 rounded-full px-5 text-sm font-semibold shadow-[0_8px_24px_rgb(0_0_0/0.18)] sm:right-6 sm:bottom-6 md:h-12 [--button-bg:var(--color-coral-dark)] [--button-bg-hover:var(--color-coral-dark)] [--button-fg:white]"
      >
        <Sparkle className="size-4" />
        Ask AI
      </Button>
      <ChatPanel isOpen={isOpen} onOpenChange={setIsOpen} messages={messages} />
    </AssistantContext>
  );
}
