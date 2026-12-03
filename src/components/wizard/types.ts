export const CUSTOM_OPTION_ID = "__custom__" as const;

export interface QuestionSelection {
  optionId: string;
  customText: string;
}

export type ClarificationSelections = Record<string, QuestionSelection>;
