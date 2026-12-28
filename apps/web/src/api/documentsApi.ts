import type { DocumentAnswer, QuestionInput } from "@creatorapp/shared";
import { apiRequest } from "@/lib/apiRequest";
import { documents } from "./Url";

export function askDocuments(input: QuestionInput) {
  return apiRequest<DocumentAnswer>(documents.ask, { method: "POST", json: input });
}
