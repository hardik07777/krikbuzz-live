export type HealthResponse = { status: "ok" };
export type Role = "fan" | "admin";
export type PredictionBucket = "0-5" | "6-10" | "11+";

// Initial event contract, to be extended with authoritative match snapshots.
export interface BallEvent {
  type: "ball";
  matchId: string;
  seq: number;
  innings: number;
  over: number;
  legal: boolean;
  batterRuns: number;
  extraRuns: number;
  wicket: boolean;
  striker: string;
  bowler: string;
  createdAt: string;
}
