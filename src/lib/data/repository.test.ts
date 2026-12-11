import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  getActiveCompetitions,
  getMarkedFixtureIds,
  getMatchBySlug,
  getScheduleForDate,
  getTeamSchedule,
  getTodaySchedule,
  getUpcomingSchedule,
  setFixtureMarking,
} from "./repository";

describe("Repository local persistence & today schedule", () => {
  it("loads today's seeded schedule in Brasília timezone", async () => {
    const fixedNow = new Date("2026-12-04T15:00:00.000Z"); // 12:00 BRT
    const schedule = await getTodaySchedule(fixedNow);

    expect(schedule.dateKeyBrt).toBe("2026-12-04");
    expect(schedule.matches.length).toBeGreaterThanOrEqual(5);
  });

  it("persists and removes anonymous fan markings locally across reads", async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "rnt-test-"));
    const storePath = path.join(tmpDir, "local-store.json");
    const deviceToken = "anon-device-123";

    expect(await getMarkedFixtureIds(deviceToken, { localStorePath: storePath })).toEqual(
      []
    );

    const afterMark = await setFixtureMarking(
      { deviceToken, fixtureId: "seed-2026-12-04-1", marked: true },
      { localStorePath: storePath }
    );
    expect(afterMark).toEqual(["seed-2026-12-04-1"]);

    const persisted = await getMarkedFixtureIds(deviceToken, {
      localStorePath: storePath,
    });
    expect(persisted).toEqual(["seed-2026-12-04-1"]);

    const afterUnmark = await setFixtureMarking(
      { deviceToken, fixtureId: "seed-2026-12-04-1", marked: false },
      { localStorePath: storePath }
    );
    expect(afterUnmark).toEqual([]);

    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("loads schedule for tomorrow, upcoming window, competitions, and match by slug", async () => {
    const fixedNow = new Date("2026-12-04T15:00:00.000Z");
    const tomorrow = await getScheduleForDate("2026-12-05", fixedNow);
    expect(tomorrow.dateKeyBrt).toBe("2026-12-05");
    expect(tomorrow.matches.length).toBeGreaterThanOrEqual(4);

    const upcoming = await getUpcomingSchedule(3, fixedNow);
    expect(upcoming.length).toBeGreaterThanOrEqual(12);

    const competitions = await getActiveCompetitions();
    expect(competitions.some((c) => c.slug === "brasileirao-serie-a")).toBe(
      true
    );

    const firstSlug = tomorrow.matches[0].slug;
    const found = await getMatchBySlug(firstSlug, fixedNow);
    expect(found?.slug).toBe(firstSlug);

    const lateNightBrt = new Date("2026-12-11T01:30:00.000Z"); // 22:30 BRT on Dec 10
    const brtToday = await getTodaySchedule(lateNightBrt);
    expect(brtToday.dateKeyBrt).toBe("2026-12-10");

    const teamSchedule = await getTeamSchedule("corinthians", fixedNow);
    expect(teamSchedule?.team.slug).toBe("corinthians");
    expect(teamSchedule?.allMatches.length).toBeGreaterThan(0);
  });
});
