export const STAGES = [
  { id: "arrive", label: "Arrive" },
  { id: "read", label: "Read" },
  { id: "meditate", label: "Meditate" },
  { id: "pray", label: "Pray and rest" },
  { id: "finish", label: "Finish" },
] as const;

export type StageId = (typeof STAGES)[number]["id"];
