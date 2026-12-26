# Evaluation / demonstration guide

1. Run the app in production-style mode, visit localhost:4000. The demo starts on
   boot and updates automatically every ~2 seconds even without fans.
2. Open a second browser and see both scoreboards update. Disconnect/reconnect
   using DevTools. Cursor-based replay closes any gap before ready.
3. Sign up two fans. Predict upcoming over, try a duplicate from the same user,
   and wait until a full over ends. Check the leaderboard.
4. Send friendly chat from one fan and observe the second. Send abusive chat
   to see 422; try more than five attempts in ten seconds to see 429.
5. Ask "Who is the top scorer?", "Current run rate?", "What was the last ball?",
   and an unrelated question. Answers use stored match facts, and outside
   questions are refused. Configure a Gemini key to demonstrate actual AI
   selection and AI moderation; no key means clearly labeled data mode.
6. Admin credentials come from environment variables. Fan attempts to simulate
   get 403; anonymous attempts 401.
7. PWA: load from the built server, then go offline and reload to see last cached
   score. Restore connectivity for replay. Voice availability varies by browser.
8. With VAPID configured, enable push while signed in, grant permissions, close
   the page and observe a wicket alert. Otherwise local notifications work only
   while app is open. The live external push service needs verification.
9. For G1 run Docker Compose with the scale profile and open ports 4000 and 4001.
   The optional integration test checks Redis fan-out across two local runtimes.
10. Run npm test, npm run build, and npm run test:e2e on a browser-enabled host.

## Coverage and limitations

Mandatory code paths implemented. Local API/unit tests and 50-client WebSocket
fan-out test are executable without remote services. The 50-client result is
local, not an Internet latency SLA. Browser, real Gemini, real Redis, VAPID push,
and actual public deployment depend on available providers/configuration.
