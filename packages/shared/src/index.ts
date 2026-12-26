export type HealthResponse = { status: "ok" };
export type Role = "fan" | "admin";
export interface User { id: string; email: string; name: string; role: Role }
export interface AuthResponse { token: string; user: User }
export const BUCKETS = ["0-5", "6-10", "11+"] as const;
export type PredictionBucket = typeof BUCKETS[number];
export interface Batter { name: string; runs: number; balls: number; fours: number; sixes: number; out: boolean }
export interface Score {
  matchId: string; seq: number; cycle: number; innings: number; inningsInCycle: 1 | 2;
  batting: string; bowling: string; runs: number; wickets: number; legalBalls: number;
  overs: string; runRate: number; target: number | null; closed: boolean; result: string | null;
  striker: string; nonStriker: string; bowler: string; batters: Batter[];
  firstInnings: { team: string; runs: number; wickets: number; overs: string } | null;
  nextPrediction: { innings: number; over: number } | null;
}
export interface BallEvent {
  type: "ball"; matchId: string; seq: number; innings: number; over: number; ball: number;
  legal: boolean; batterRuns: number; extraRuns: number; extraType: "wide" | "no-ball" | null;
  wicket: boolean; striker: string; bowler: string; createdAt: string; score: Score;
  commentary: string; commentarySource: "fallback" | "ai";
}
export interface Prediction { id: string; innings: number; over: number; bucket: PredictionBucket; points: number | null; status: "pending" | "scored" | "void" }
export interface Leader { userId: string; name: string; points: number; correct: number; scored: number }
export interface ChatMessage { id: string; matchId: string; userId: string; name: string; text: string; createdAt: string }
export interface InningsSummary { innings: number; highlights: string[]; source: "fallback" | "ai" }
export type MatchEvent = BallEvent | {type: "commentary"; seq: number; matchId: string; commentary: string; commentarySource: "ai"} | {type: "chat"; message: ChatMessage} | {type: "leaderboard"; leaderboard: Leader[]} | {type:"summary"; summary:InningsSummary} | {type:"ready"; seq:number};
