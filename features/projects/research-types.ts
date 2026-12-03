export interface ProjectResearchSource {
  title: string;
  url: string;
  excerpt: string;
}

export interface ProjectResearchState {
  status: "idle" | "error" | "success";
  question?: string;
  message?: string;
  answer?: string;
  sources?: ProjectResearchSource[];
}

export const initialProjectResearchState: ProjectResearchState = {
  status: "idle",
};
