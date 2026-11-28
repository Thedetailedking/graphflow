export interface QuestionSelection {
  optionId: string;
  customText: string;
}

export type ClarificationSelections = Record<string, QuestionSelection>;
