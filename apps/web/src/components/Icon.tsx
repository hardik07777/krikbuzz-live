const paths = {
  live:"M9 9a4.3 4.3 0 0 0 0 6m6-6a4.3 4.3 0 0 1 0 6M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14M11 12a1 1 0 1 0 2 0 1 1 0 1 0-2 0",
  predict:"M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 6-6m0 0V2l-3 3v4h4l3-3z",
  chat:"M21 11.5a9 9 0 0 1-13 8L3 21l1.5-5A9 9 0 1 1 21 11.5ZM8 12h.1m3.9 0h.1m3.9 0h.1",
  ask:"M10 4q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9ZM19 2v6m-3-3h6",
  bell:"M6 9a6 6 0 1 1 12 0q0 5 2.5 8h-17Q6 14 6 9Zm4 11q2 2 4 0",
  user:"M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 6 0 0 1 16 0",
  table:"M3 4h18v16H3zM3 9h18M3 14h18M10 9v11",
  cup:"M7 3h10v6a5 5 0 0 1-10 0zM7 5H3q0 7 5 7m9-7h4q0 7-5 7m-4 2v6m-4 1h8",
  bat:"M3 16 14 5l5 5L8 21zM17 7l5-5",
  mic:"M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0m-7 7v4"
};
export function Icon({name}:{name:keyof typeof paths}){
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;
}
