"use client";

import { useEffect, useRef } from "react";
import type { DocumentAnswer, DocumentSource } from "@creatorapp/shared";
import { ErrorText } from "@/components/shared/ErrorText";
import { Button, Drawer } from "@/components/ui";
import { AgentAnswer } from "./AgentAnswer";
import { useAssistant } from "./AssistantProvider";
import { ModeTabs } from "./ModeTabs";
import { QuestionForm } from "./QuestionForm";

const TEXT = {
  calendar: {
    intro: "Changes your calendar when you ask. It can be wrong, so check the changes. You can undo them.",
    waiting: "Working on your calendar. This can take a minute or two…",
    examples: [
      "Add a shoot on Friday at 3 PM",
      "I want 4 shoots of 2 hours next month",
      "What is on my calendar tomorrow?",
    ],
  },
  documents: {
    intro: "Answers from your documents. It can be wrong, so check the source.",
    waiting: "Reading your documents. This can take a minute…",
    examples: ["What do I charge for a 30-minute video call?", "What is my refund policy?", "Which days am I off?"],
  },
};

type ChatPanelProps = { isOpen: boolean; onOpenChange: (isOpen: boolean) => void };

export function ChatPanel({ isOpen, onOpenChange }: ChatPanelProps) {
  const { mode, messages } = useAssistant();
  return (
    <Drawer.Backdrop isOpen={isOpen} onOpenChange={onOpenChange} className="bg-action-dark/[0.22]">
      <Drawer.Content placement="right">
        <Drawer.Dialog className="flex w-full max-w-none flex-col gap-4 rounded-none bg-white p-4 sm:w-[440px] sm:p-6">
          <Drawer.Header className="flex flex-row items-start justify-between gap-3 p-0">
            <div className="grid gap-1">
              <Drawer.Heading className="text-[19px] leading-[25px] font-semibold">AI assistant</Drawer.Heading>
              <p className="text-[13px] leading-[17px] text-text-secondary">{TEXT[mode].intro}</p>
            </div>
            <Button
              isIconOnly
              aria-label="Close"
              onPress={() => onOpenChange(false)}
              className="size-10 min-w-0 rounded-lg text-base text-text-secondary md:size-10 [--button-bg-hover:var(--color-coral-light)] [--button-bg:transparent]"
            >
              ✕
            </Button>
          </Drawer.Header>
          <ModeTabs />

          <Drawer.Body className="m-0 min-h-0 flex-1 overflow-y-auto p-0">
            {messages.length === 0 ? <Examples /> : <Messages />}
          </Drawer.Body>

          <QuestionForm />
        </Drawer.Dialog>
      </Drawer.Content>
    </Drawer.Backdrop>
  );
}

function Examples() {
  const { mode, ask } = useAssistant();
  return (
    <div className="grid justify-items-start gap-2.5">
      <p className="text-sm text-text-secondary">Try one of these:</p>
      {TEXT[mode].examples.map((question) => (
        <button
          key={question}
          type="button"
          onClick={() => ask(question)}
          className="min-h-11 cursor-pointer rounded-xl border border-border-default px-3.5 py-2 text-left text-sm font-medium hover:bg-coral-light"
        >
          {question}
        </button>
      ))}
    </div>
  );
}

function Messages() {
  const { mode, messages, ask, isWaiting } = useAssistant();
  const newest = messages.at(-1);
  const newestId = newest?.id;
  const isAnswered = Boolean(newest?.answer ?? newest?.reply ?? newest?.error);
  const lastMessage = useRef<HTMLLIElement>(null);

  // Show the newest question, and its answer when it arrives. Pressing Undo higher up must not scroll.
  useEffect(() => {
    lastMessage.current?.scrollIntoView({ block: "start" });
  }, [newestId, isAnswered]);

  return (
    <ol role="log" aria-label="Chat" className="grid gap-6 text-sm leading-[21px] text-text-primary">
      {messages.map((message) => {
        const { id, question, answer, reply, error } = message;
        return (
          <li key={id} ref={id === newestId ? lastMessage : null} className="grid gap-3">
            <p className="ml-8 justify-self-end rounded-2xl rounded-br-md bg-coral-soft px-4 py-2.5 break-words">
              {question}
            </p>
            {answer && <Answer {...answer} />}
            {reply && <AgentAnswer message={message} />}
            {error && (
              <div className="flex flex-wrap items-center gap-3">
                <ErrorText>{error}</ErrorText>
                <button
                  type="button"
                  disabled={isWaiting}
                  onClick={() => ask(question)}
                  className="cursor-pointer text-[13px] font-semibold underline"
                >
                  Try again
                </button>
              </div>
            )}
            {!answer && !reply && !error && (
              <p className="animate-pulse text-text-secondary motion-reduce:animate-none">{TEXT[mode].waiting}</p>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function Answer({ answer, sources }: DocumentAnswer) {
  if (answer === null) return <p>I couldn&apos;t find that in your documents.</p>;
  return (
    <div className="grid gap-2.5">
      <p className="break-words">{answer}</p>
      {sources.map((source) => (
        <Source key={source.text} source={source} />
      ))}
    </div>
  );
}

// Opens to show the passage the answer came from.
function Source({ source }: { source: DocumentSource }) {
  return (
    <details className="rounded-xl border border-border-default bg-coral-light text-[13px] leading-[19px]">
      <summary className="cursor-pointer rounded-xl px-3.5 py-2.5 font-semibold break-words outline-offset-0 outline-coral-dark focus-visible:outline-2">
        {source.document}, page {source.page}
      </summary>
      <p className="px-3.5 pb-3 whitespace-pre-line text-text-secondary">{source.text}</p>
    </details>
  );
}
