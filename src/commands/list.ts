import { listSessions } from "../storage/index.js";

export async function runList(cwd: string): Promise<void> {
  const sessions = await listSessions(cwd);
  console.log(
    JSON.stringify(
      sessions.map((session) => ({
        id: session.id,
        provider: session.provider,
        startedAt: session.startedAt,
        updatedAt: session.updatedAt,
        turnCount: session.turnCount,
      })),
      null,
      2,
    ),
  );
}

