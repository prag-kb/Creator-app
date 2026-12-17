"use client";

import { FileTrigger, type FileTriggerProps } from "react-aria-components";

/**
 * Opens the browser's file picker from its child (a PmButton), with no native <input> in our code.
 * React Aria's FileTrigger: the same accessibility layer HeroUI is built on. Passed through.
 *   <PmFileTrigger acceptedFileTypes={["image/png"]} onSelect={…}><PmButton>…</PmButton></PmFileTrigger>
 */
export type PmFileTriggerProps = FileTriggerProps;
export function PmFileTrigger(props: PmFileTriggerProps) {
  return <FileTrigger {...props} />;
}
