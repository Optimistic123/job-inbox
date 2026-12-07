export type ParsedJob = {
  title: string;
  company: string;
  location: string;
  url: string;
  remote: boolean;
  relocation: boolean;
  skills: string[];
  titleSignals: string[];
  sourceMessageId: string;
};

export type RankedJob = ParsedJob & {
  id: string;
  score: number;
};

export type MailInput = {
  id?: string;
  subject?: string;
  html?: string;
  text?: string;
};

export type DashboardJob = {
  id: string;
  title: string;
  company: string;
  location: string;
  url: string;
  remote: boolean;
  relocation: boolean;
  skills: string[];
  titleSignals: string[];
  score: number;
  sample: boolean;
};

export type DashboardData = {
  viewer: {
    name: string;
    email: string;
    simulated: boolean;
    signedIn: boolean;
  };
  gmail: {
    configured: boolean;
    connected: boolean;
    email: string;
  };
  source: "sample" | "gmail" | "empty";
  notice: string | null;
  jobs: DashboardJob[];
  stats: {
    roles: number;
    remote: number;
    relocation: number;
  };
};
