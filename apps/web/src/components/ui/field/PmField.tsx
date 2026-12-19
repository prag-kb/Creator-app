"use client";

import {
  Description,
  FieldError,
  Input,
  Label,
  TextField,
  type DescriptionProps,
  type FieldErrorProps,
  type InputProps,
  type LabelProps,
  type TextFieldProps,
} from "@heroui/react";


export type PmTextFieldProps = TextFieldProps;
export function PmTextField(props: PmTextFieldProps) {
  return <TextField {...props} />;
}

export type PmLabelProps = LabelProps;
export function PmLabel(props: PmLabelProps) {
  return <Label {...props} />;
}

export type PmInputProps = InputProps;
export function PmInput(props: PmInputProps) {
  return <Input {...props} />;
}

export type PmDescriptionProps = DescriptionProps;
export function PmDescription(props: PmDescriptionProps) {
  return <Description {...props} />;
}

export type PmFieldErrorProps = FieldErrorProps;
export function PmFieldError(props: PmFieldErrorProps) {
  return <FieldError {...props} />;
}
