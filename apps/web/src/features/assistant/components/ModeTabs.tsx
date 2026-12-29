"use client";

import { Tabs } from "@/components/ui";
import { useAssistant, type ChatMode } from "./AssistantProvider";

const MODES: { id: ChatMode; label: string }[] = [
  { id: "calendar", label: "Calendar" },
  { id: "documents", label: "Documents" },
];

export function ModeTabs() {
  const { mode, setMode } = useAssistant();
  return (
    <Tabs selectedKey={mode} onSelectionChange={(key) => setMode(key as ChatMode)} className="w-fit max-w-full">
      <Tabs.ListContainer className="rounded-xl border border-border-default bg-white">
        <Tabs.List aria-label="What the assistant uses" className="gap-1 p-1">
          {MODES.map(({ id, label }) => (
            <Tabs.Tab
              key={id}
              id={id}
              className="h-9 w-auto rounded-[9px] px-[18px] text-sm font-medium text-text-secondary data-[selected=true]:font-semibold data-[selected=true]:text-white"
            >
              {label}
              <Tabs.Indicator className="rounded-[9px] bg-action-dark shadow-none" />
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs.ListContainer>
    </Tabs>
  );
}
