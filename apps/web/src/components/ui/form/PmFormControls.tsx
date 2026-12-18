"use client";

import {
  Checkbox,
  ListBox,
  Radio,
  RadioGroup,
  RangeCalendar,
  Select,
  Switch,
  Tabs,
  TextArea,
} from "@heroui/react";
import type { ComponentProps } from "react";

/**
 * HeroUI form controls, passed straight through with all their parts (see HeroUI docs for each).
 * Used by Bookings (decline reasons, message, Copy hours days) and Availability (tabs, rules,
 * time lists, unavailable-days calendar).
 */
export const PmCheckbox = Checkbox;
export const PmRadioGroup = RadioGroup;
export const PmRadio = Radio;
export const PmTextArea = TextArea;
export const PmSelect = Select;
export const PmListBox = ListBox;
export const PmSwitch = Switch;
export const PmTabs = Tabs;
export const PmRangeCalendar = RangeCalendar;

export type PmCheckboxProps = ComponentProps<typeof Checkbox>;
export type PmRadioGroupProps = ComponentProps<typeof RadioGroup>;
export type PmRadioProps = ComponentProps<typeof Radio>;
export type PmTextAreaProps = ComponentProps<typeof TextArea>;
export type PmSelectProps = ComponentProps<typeof Select>;
export type PmListBoxProps = ComponentProps<typeof ListBox>;
export type PmSwitchProps = ComponentProps<typeof Switch>;
export type PmTabsProps = ComponentProps<typeof Tabs>;
export type PmRangeCalendarProps = ComponentProps<typeof RangeCalendar>;
