// Reads the public artifacts page and writes artifacts.json.
// No dependencies. On any unexpected input it exits non-zero and leaves the file as it was.
import { readFile, writeFile } from "node:fs/promises";

const PAGE = "https://shieldplayers.com/fivem-artifacts/";
const OUT = new URL("../artifacts.json", import.meta.url);

const PLATFORM = {
  "FiveM / RedM Legacy": "legacy",
  "FiveM for GTAV Enhanced": "enhanced",
};
const OS = { Windows: "windows", Linux: "linux" };
const BRANCH = { Recommended: "recommended", Latest: "latest", "Single list": null };
const GAME = { FiveM: "fivem", RedM: "redm" };
const NO_NAME = new Set(["Base game without any DLCs", "No name in the official list"]);

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', "#x27": "'", "#39": "'" };
const decode = (text) => text.replace(/&(#?\w+);/g, (all, name) => ENTITIES[name] ?? all);

/** Every table of the page as rows of cells: `{ text, href }`. */
function tables(html) {
  return [...html.matchAll(/<table[\s\S]*?<\/table>/g)].map(([table]) =>
    [...table.matchAll(/<tr[\s\S]*?<\/tr>/g)].map(([row]) =>
      [...row.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/g)].map(([, cell]) => ({
        text: decode(
          cell
            .replace(/<svg[\s\S]*?<\/svg>/g, "")
            .replace(/<[^>]+>/g, "")
            .trim(),
        ),
        href: decode(cell.match(/href="([^"]+)"/)?.[1] ?? ""),
      })),
    ),
  );
}

function fail(message) {
  throw new Error(message);
}

function pick(map, key, what) {
  return key in map ? map[key] : fail(`unknown ${what}: "${key}"`);
}

function integer(text, what) {
  return /^\d{1,9}$/.test(text) ? Number(text) : fail(`${what} is not a number: "${text}"`);
}

function https(url, what) {
  return url.startsWith("https://") ? url : fail(`${what} is not an https URL: "${url}"`);
}

function header(rows, expected, what) {
  const found = rows[0]?.map((cell) => cell.text).join("|");
  if (found !== expected) fail(`${what} table has unexpected columns: "${found}"`);
  return rows.slice(1);
}

function parseBuilds(rows) {
  return header(rows, "Build|Newest game build|Platform|System|Branch|Download", "builds").map(
    ([build, gameBuild, platform, os, branch, download]) => ({
      platform: pick(PLATFORM, platform.text, "platform"),
      os: pick(OS, os.text, "system"),
      branch: pick(BRANCH, branch.text, "branch"),
      build: integer(build.text, "build"),
      gameBuild: integer(gameBuild.text, "game build"),
      file: download.text || fail("download without a file name"),
      url: https(download.href, "download"),
    }),
  );
}

function parseGameBuilds(rows) {
  return header(rows, "Game|Game build|Update|Minimum server version|Source", "game builds").map(
    ([game, build, name, minServer, source]) => {
      const min = minServer.text.match(/^(above )?(\d{1,9})$/);
      if (!min && minServer.text !== "Not published")
        fail(`unknown minimum server version: "${minServer.text}"`);
      return {
        game: pick(GAME, game.text, "game"),
        build: integer(build.text, "game build"),
        name: NO_NAME.has(name.text) ? null : name.text || fail("game build without a name"),
        minServerBuild: min ? Number(min[2]) : null,
        minServerBuildExclusive: Boolean(min?.[1]),
        source: https(source.href, "source"),
      };
    },
  );
}

/** The newest build of a platform and branch, with one download per system. */
function summary(builds, platform, branch) {
  const rows = builds.filter((b) => b.platform === platform && b.branch === branch);
  const build = Math.max(...rows.map((b) => b.build));
  const url = (os) =>
    rows.find((b) => b.build === build && b.os === os)?.url ??
    fail(`no ${os} download for ${platform} ${branch ?? "single list"} ${build}`);
  return { build, windows: url("windows"), linux: url("linux") };
}

const res = await fetch(PAGE, { headers: { "User-Agent": "fivem-artifacts-updater" } });
if (!res.ok) fail(`${PAGE} answered ${res.status}`);
const html = await res.text();

const [buildRows, gameBuildRows] = tables(html);
if (!buildRows || !gameBuildRows) fail("the page does not have the two expected tables");

const builds = parseBuilds(buildRows);
const gameBuilds = parseGameBuilds(gameBuildRows);
if (!gameBuilds.length) fail("the game builds table is empty");

const updatedAt = html.match(/<time dateTime="(\d{4}-\d{2}-\d{2})"/)?.[1] ?? fail("no update date");
const source = https(
  decode(html.match(/<\/time>[\s\S]{0,200}?<a href="([^"]+)"/)?.[1] ?? ""),
  "official source",
);

const data = {
  schemaVersion: 1,
  updatedAt,
  page: PAGE,
  source,
  recommended: summary(builds, "legacy", "recommended"),
  latest: summary(builds, "legacy", "latest"),
  enhanced: summary(builds, "enhanced", null),
  builds,
  gameBuilds,
};

const next = `${JSON.stringify(data, null, 2)}\n`;
const current = await readFile(OUT, "utf8").catch(() => "");
if (next === current) {
  console.log("artifacts.json: no change");
} else {
  await writeFile(OUT, next);
  console.log(`artifacts.json: ${builds.length} builds, ${gameBuilds.length} game builds`);
}
