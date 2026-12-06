# fivem-artifacts

A public JSON file with the current FiveM server artifacts (server builds).
It lists the Recommended and Latest builds for FiveM / RedM Legacy (FXServer) and the single list of FiveM for GTAV Enhanced, for Windows and Linux.
It also lists the game builds that `sv_enforceGameBuild` accepts and the server build that each one needs.
The human-readable version of this data is the table at https://shieldplayers.com/fivem-artifacts/ (maintained by Shield Players).

The build list comes from the official Cfx.re download page, https://docs.fivem.net/docs/server-download/.
Every download URL points at the official Cfx.re servers. This repository hosts no server files.
When you download a build, you accept the Cfx.re platform license agreement.

## Raw URL

```text
https://raw.githubusercontent.com/shield-players/fivem-artifacts/main/artifacts.json
```

## Usage in a shell

These examples use `curl` and `jq`.

Print the recommended build number:

```sh
curl -fsSL https://raw.githubusercontent.com/shield-players/fivem-artifacts/main/artifacts.json \
  | jq '.recommended.build'
```

Download the recommended Linux archive:

```sh
url=$(curl -fsSL https://raw.githubusercontent.com/shield-players/fivem-artifacts/main/artifacts.json \
  | jq -r '.recommended.linux')
curl -fL -o fx.tar.xz "$url"
```

Print the server build that Cfx.re named for FiveM game build 3889:

```sh
curl -fsSL https://raw.githubusercontent.com/shield-players/fivem-artifacts/main/artifacts.json \
  | jq '.gameBuilds[] | select(.game == "fivem" and .build == 3889) | .minServerBuild'
```

## Usage in a FiveM server resource (Lua)

Put this in a server script. It reads the running build from the `version` convar.
That value looks like `FXServer-master SERVER v1.0.0.38435 win32`. The build is the fourth number of the `v1.0.0.N` part (here `38435`).

```lua
local URL = "https://raw.githubusercontent.com/shield-players/fivem-artifacts/main/artifacts.json"

PerformHttpRequest(URL, function(status, body, headers)
    if status ~= 200 or not body then
        print(("[artifacts] request failed (status %s)"):format(tostring(status)))
        return
    end

    local ok, data = pcall(json.decode, body)
    if not ok or type(data) ~= "table" or type(data.recommended) ~= "table"
        or type(data.recommended.build) ~= "number" then
        print("[artifacts] could not decode artifacts.json")
        return
    end

    local running = tonumber(GetConvar("version", ""):match("v%d+%.%d+%.%d+%.(%d+)"))
    local recommended = data.recommended.build

    if running and running < recommended then
        print(("[artifacts] server build %d is older than the recommended build %d"):format(running, recommended))
    end
end, "GET")
```

The `recommended` object is for FiveM / RedM Legacy. A FiveM for GTAV Enhanced server uses the `enhanced` object.

## Schema

The file is described by [`artifacts.schema.json`](artifacts.schema.json) (JSON Schema 2020-12).
All build numbers are JSON integers. All URLs start with `https://`.

### Top level

| Field | Type | Meaning |
| --- | --- | --- |
| `schemaVersion` | integer | Version of the format. The value is `1`. |
| `updatedAt` | string | Day (UTC, `YYYY-MM-DD`) on which the list was read from the official download page. |
| `page` | string | Human-readable version of this data. |
| `source` | string | Official Cfx.re page the builds come from. |
| `recommended` | object | Newest FiveM / RedM Legacy build on the Recommended branch. |
| `latest` | object | Newest FiveM / RedM Legacy build on the Latest branch. |
| `enhanced` | object | Newest FiveM for GTAV Enhanced build. Enhanced has one list, with no branches. |
| `builds` | array | Every download the page lists, in page order. |
| `gameBuilds` | array | Game builds accepted by `sv_enforceGameBuild`, oldest first for each game. |

### `recommended`, `latest` and `enhanced`

| Field | Type | Meaning |
| --- | --- | --- |
| `build` | integer | Server build number. |
| `windows` | string | Download URL of the Windows archive. |
| `linux` | string | Download URL of the Linux archive. |

### `builds[]`

| Field | Type | Meaning |
| --- | --- | --- |
| `platform` | `"legacy"` or `"enhanced"` | `legacy` is FiveM / RedM Legacy (FXServer). `enhanced` is FiveM for GTAV Enhanced (cfx-server). |
| `os` | `"windows"` or `"linux"` | Operating system of the archive. |
| `branch` | `"recommended"`, `"latest"` or `null` | Update branch. `null` on Enhanced, which has one list. |
| `build` | integer | Server build number. |
| `gameBuild` | integer | Newest FiveM game build that Cfx.re announced as supported for this server build. On Enhanced rows, the latest game build. |
| `file` | string | Archive file name. |
| `url` | string | Download URL on the official Cfx.re servers. |

### `gameBuilds[]`

| Field | Type | Meaning |
| --- | --- | --- |
| `game` | `"fivem"` or `"redm"` | Game. |
| `build` | integer | Game build number. |
| `name` | string or `null` | Name of the game update. `null` when the official list gives none. |
| `minServerBuild` | integer or `null` | Server build that Cfx.re named when it released support for this game build. `null` when Cfx.re published no number. |
| `minServerBuildExclusive` | boolean | `true` when the announcement said "above" `minServerBuild`. Then the server build must be greater than `minServerBuild`. |
| `source` | string | Where the row comes from. |

### Example

Trimmed. The arrays have more items in the real file.

```json
{
  "schemaVersion": 1,
  "updatedAt": "2026-12-06",
  "page": "https://shieldplayers.com/fivem-artifacts/",
  "source": "https://docs.fivem.net/docs/server-download/",
  "recommended": {
    "build": 38435,
    "windows": "https://cfx-downloads.akamaized.net/prod/01a23105-9ad4-74c6-a1bf-97e6515e5948/server.7z",
    "linux": "https://cfx-downloads.akamaized.net/prod/01a23105-a67f-78e3-9b08-b9484342f464/fx.tar.xz"
  },
  "latest": {
    "build": 38783,
    "windows": "https://cfx-downloads.akamaized.net/prod/01a241a0-267e-76e7-a9c5-de7adc27f309/server.7z",
    "linux": "https://cfx-downloads.akamaized.net/prod/01a241a0-31c5-7c40-a04e-b455d7bb57e5/fx.tar.xz"
  },
  "enhanced": {
    "build": 182,
    "windows": "https://cfx-downloads.akamaized.net/prod/01a241fc-e1f1-7c70-9946-dd8a5dd97ba9/cfx-server_win_x64.zip",
    "linux": "https://cfx-downloads.akamaized.net/prod/01a241fc-f60a-7d1e-bf9c-09b478267a2c/cfx-server_linux_x64.tar.xz"
  },
  "builds": [
    {
      "platform": "legacy",
      "os": "linux",
      "branch": "recommended",
      "build": 38435,
      "gameBuild": 3889,
      "file": "fx.tar.xz",
      "url": "https://cfx-downloads.akamaized.net/prod/01a23105-a67f-78e3-9b08-b9484342f464/fx.tar.xz"
    },
    {
      "platform": "enhanced",
      "os": "windows",
      "branch": null,
      "build": 182,
      "gameBuild": 3889,
      "file": "cfx-server_win_x64.zip",
      "url": "https://cfx-downloads.akamaized.net/prod/01a241fc-e1f1-7c70-9946-dd8a5dd97ba9/cfx-server_win_x64.zip"
    }
  ],
  "gameBuilds": [
    {
      "game": "fivem",
      "build": 2699,
      "name": "The Criminal Enterprises",
      "minServerBuild": 5755,
      "minServerBuildExclusive": true,
      "source": "https://forum.cfx.re/t/cfx-re-community-pulse-august-2022-edition/4902722"
    },
    {
      "game": "fivem",
      "build": 3889,
      "name": "The Kortz Center Heist",
      "minServerBuild": 35245,
      "minServerBuildExclusive": false,
      "source": "https://forum.cfx.re/t/support-for-gta-online-the-kortz-center-heist-update-is-available-now/5422124"
    },
    {
      "game": "redm",
      "build": 1491,
      "name": "September 2022 update",
      "minServerBuild": null,
      "minServerBuildExclusive": false,
      "source": "https://docs.fivem.net/docs/server-manual/server-commands/"
    }
  ]
}
```

### Compatibility

`schemaVersion` changes only on a breaking change: a field is removed, renamed, or changes type.
New fields can be added without a change to `schemaVersion`. Consumers must ignore fields they do not know.

## How it is updated

1. A GitHub Actions workflow ([`.github/workflows/update.yml`](.github/workflows/update.yml)) runs once a day. You can also start it manually.
2. The workflow runs [`scripts/update.mjs`](scripts/update.mjs). The script reads the public table at https://shieldplayers.com/fivem-artifacts/ and writes `artifacts.json`. That table lists the builds from the official Cfx.re download page.
3. If the page is not as expected (other columns, an unknown value, a missing URL), the script exits with a non-zero code and keeps the current file.
4. The workflow commits `artifacts.json` only when the data changed.

The data changes when the list on the official page changes. `updatedAt` is the day the list was read from the official page, not the day of the last workflow run.

To run the updater locally (Node 18 or newer, no install step):

```sh
node scripts/update.mjs
```

## Disclaimer

This project is independent. It is not affiliated with, endorsed by or sponsored by Cfx.re, Rockstar Games or Take-Two Interactive.
FiveM, RedM and GTA are trademarks of their owners.

## License

MIT. See [`LICENSE`](LICENSE).
