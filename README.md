# Lexicon DJ Plugins

Organize a batch of tracks by the month you added them, then build genre playlists you can browse by musical key and energy.

These two independent JavaScript plugins run inside [Lexicon DJ](https://www.lexicondj.com/). Both work on the tracks you select. You can run them together after each import or install just the one you need.

| Plugin | What it does | Installable ZIP |
| --- | --- | --- |
| **Year-Month Added** | Turns **Date Added** into a monthly Custom Tag such as `2026-12`. | [Download tagger](./outputs/Year-Month-Added.zip?raw=true) |
| **Playlists - Year-Month Added and Genre** | Combines monthly tags with **Genre** to build playlists such as `2026-12 - House`, sorted by **Key** and **Energy**. | [Download playlist builder](./outputs/Year-Month-Added-Genre.zip?raw=true) |

[Quick start](#quick-start) · [Example](#worked-example) · [Tag rules](#monthly-tags) · [Playlist rules](#monthly-genre-playlists) · [Sorting](#key-and-energy) · [Troubleshooting](#troubleshooting) · [Development](#development)

> [!IMPORTANT]
> The playlist builder keeps existing tracks and **reorders the entire matching playlist**, including tracks outside your selection. If you want to preserve a hand-picked running order, keep that playlist outside the destination folder or make a copy first.

## Quick start

### Before you install

- Use the Lexicon DJ desktop app with plugin support and access to [Custom Tags](https://www.lexicondj.com/manual/tags). Lexicon currently lists Custom Tags on the Essential and Ultimate plans.
- The plugins were developed with Lexicon DJ **1.12.12 on Windows**. The macOS path is included for reference.
- The action names are in English. The plugin descriptions, reports and diagnostic messages are in **Brazilian Portuguese**. See [Reading the reports](#reading-the-reports) for an English guide.
- For a first run, choose a small selection you can check easily. Before a large update, consider creating a [Lexicon database backup](https://www.lexicondj.com/manual/database-backup) under **Backup → Database Backup → Create Database Backup**.

### Install

1. Download one or both plugin ZIPs from the table above. GitHub's **Code → Download ZIP** contains the entire repository. If you downloaded that archive, extract it first and find the two plugin ZIPs under `outputs/`.
2. Place the individual ZIPs in the `Plugins` folder inside your Lexicon documents folder. Create `Plugins` if necessary. **Keep each plugin ZIP compressed.**

   | System | Location |
   | --- | --- |
   | Windows | Open **Documents** in File Explorer, then `Lexicon\Plugins`. If Windows redirects Documents to OneDrive or another drive, use that location. |
   | macOS | In Finder, use **Go → Go to Folder** and enter `~/Documents/Lexicon/Plugins/`. |

3. Fully quit and reopen Lexicon. The actions appear in the **Plugins** menu. See the [official installation guide](https://www.lexicondj.com/manual/plugins) for menu and hotkey details.

You do not need Node.js, an API token or a running Local API server to use the plugins.

### Run after an import

1. In the track browser, select the tracks you want to organize. Check **Date Added** and **Genre** on a few rows.
2. Run **Plugins → Year-Month Added**. Review the report and check the **Tags** column. If your tracks already have the right monthly tags, you can skip this step.
3. Keep the same tracks selected or select a smaller batch. Run **Plugins → Playlists - Year-Month Added and Genre**. Wait for the report before editing the destination playlists.
4. In the playlist tree, open **Year-Month Added + Genre**. Choose a playlist and sort the **#** column ascending to see the saved order. Sorting by another column changes the [track browser view](https://www.lexicondj.com/manual/track-browser).

Both actions run manually. For a library-wide pass, open the full track list, clear any filters, focus the track browser and select all intended tracks with **Ctrl+A** on Windows or **Cmd+A** on macOS.

## Worked example

Suppose you select these five tracks in a library with no monthly tags or playlists yet.

| Track | Date Added | Genre | Key | Energy | Tag assigned |
| --- | --- | --- | --- | ---: | --- |
| A | 2026-12-01 | House | 8B | 2 | `2026-12` |
| B | 2026-12-04 | House | 8A | 7 | `2026-12` |
| C | 2026-12-10 | House | 1m | 4 | `2026-12` |
| D | 2026-11-24 | Techno | 2A | 6 | `2026-11` |
| E | 2026-12-18 | *(blank)* | 9A | 5 | `2026-12` |

The tagger creates two tags and assigns one to each track. The playlist builder creates exactly two playlists.

```text
Year-Month Added + Genre
├── 2026-11 - Techno     D
└── 2026-12 - House      C → B → A
```

Tracks C and B share a key because Open Key `1m` equals Camelot `8A`. C comes first because its energy is lower. A follows both because `8B` comes after `8A`. Track E keeps its December tag and waits for a genre. There is no empty November House or December Techno playlist.

If you later set E's **Genre** to `Techno`, select just E and run the playlist builder again. It creates `2026-12 - Techno` with one track.

## Monthly tags

**Year-Month Added** reads each selected track's `dateAdded` field and uses the calendar month in the ISO date.

- The category name is exactly `Year-Month Added`. A tag with the same label in another category is independent.
- The tagger validates the day, including leap days, and keeps the year and two-digit month. An ISO string such as `2026-12-01T00:00:00Z` produces `2026-12` without a local time-zone shift. JavaScript Date objects are converted to ISO first.
- Tracks with missing or invalid dates or an unavailable tag list are skipped and counted. If no tracks qualify, the plugin leaves the category list unchanged.
- The plugin reuses existing tags and skips associations already present. It leaves all other tags in place.

**Changing Date Added later** can leave a track with more than one month. Running the tagger adds the new month and keeps the old one. Remove an obsolete tag from that track manually if you want only one month.

## Monthly genre playlists

**Playlists - Year-Month Added and Genre** reads the existing tags in the `Year-Month Added` category. It does not calculate dates. This lets you use manually assigned monthly tags or run the builder independently of the tagger.

| Situation | Result |
| --- | --- |
| Valid month tag and a populated **Genre** | The track joins the matching `YYYY-MM - Genre` playlist. |
| Two valid month tags | The track joins both monthly playlists for its genre, once each. |
| Missing track ID, blank genre or no valid month tag | The track is skipped. A valid label has four digits, a hyphen and a month from `01` through `12`. |
| No qualifying tracks | No folder or playlist is created. |
| `Tech House`, `tech house` or repeated spaces | All match the same group. The first spelling encountered supplies the name for a new playlist. |
| `House / Disco` in a single Genre field | The full field is one genre. The plugin does not split it or use genre Custom Tags. |

### Existing playlists and repeated runs

The builder uses one top-level folder named **Year-Month Added + Genre**. Only ordinary playlists directly inside that folder with names matching the current groups are candidates for updates.

- A matching playlist keeps its tracks, receives missing track IDs and gets sorted again. A playlist with the correct contents and order is left untouched.
- A manually created playlist with a matching name in that folder is treated the same way. Playlists in other folders are left alone.
- If two items share the expected playlist name, or a folder or Smartlist occupies that name, the builder reports the conflict and skips that group. An ambiguous destination folder at the top level stops the action before it writes changes.
- Changing a genre or removing a month tag does not remove the track from its earlier playlists. Review old memberships manually if you want them removed.

### Key and Energy

The builder saves the playlist order using the actual **Key** and **Energy** fields. A key written only in the track title has no effect.

1. **Key first.** The 24 Camelot positions alternate minor and major from `1A`, `1B`, `2A`, `2B` through `12A`, `12B`. The plugin recognizes common Camelot, Open Key and musical equivalents such as `8A`, `1m` and `Am`. Missing or unrecognized keys sort after recognized keys.
2. **Energy second.** Within each key, energy rises from 0 to 10. Zero is a real value. Missing or out-of-range values come last within that key.
3. **Ties keep their relative order.** Existing tracks precede new additions when both sort fields match.

A change to Key or Energy can reorder a matching playlist even if no tracks are added. The builder never edits these fields or analyzes audio. To fill missing values, see [Lexicon's analyzer guide](https://www.lexicondj.com/manual/analyzer).

## Permissions and privacy

Lexicon shows permissions for each action. You can review the [tagger manifest](./lexicon-year-month-added/config.json) and the [playlist builder manifest](./lexicon-year-month-genre/config.json) before installation.

| Access | Tagger | Playlist builder |
| --- | --- | --- |
| Tracks | Reads the selection and can modify its `tags` field | Reads the selection. Cannot edit track fields. |
| Custom Tags | Reads all categories and tags. Can create both. | Reads all categories and tags. |
| Playlists | No access | Reads all playlists and can create folders and playlists. Can change playlist membership and order. |
| Network, plugin file access, playback control and deletion | None requested | None requested |

The builder needs library-wide playlist access to find the destination folder and existing playlists. Its code limits updates to matching playlists inside that folder. It reads **Key** and **Energy** for existing members when necessary to sort them.

Neither plugin writes to audio files, syncs to other DJ software or sends library data to an external service. Lexicon keeps local logs that can contain track names and file paths. Review and redact excerpts before sharing them.

## Reading the reports

| Message in Lexicon | Meaning |
| --- | --- |
| `Faixas selecionadas` | Number of tracks in the selection. |
| `Tags mensais criadas` | New monthly tags created. Several tracks can share one tag. |
| `Faixas que receberam a tag` | Tracks that gained a tag in this run. |
| `Faixas que já tinham a tag` | Tracks that already had the expected tag. |
| `Playlists criadas` / `Playlists atualizadas` | New playlists and existing playlists whose membership or order changed. |
| `Playlists já completas` | Playlists that needed no changes. |
| `Inclusões de faixas nas playlists` | Total additions across playlists. A track added to two playlists counts twice. |
| `Ignoradas` / `Faixas ignoradas` | Skipped tracks. The rest of the line identifies the missing or invalid field. |
| `Nome duplicado ou ocupado` | More than one matching item, or a folder or Smartlist using the expected name. |

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| No **Plugins** menu or missing action | Confirm the individual ZIPs are in the correct Documents folder, then fully restart Lexicon. Each ZIP should contain one `config.json` and one `.js` file at its root. |
| No monthly tags | Select tracks in the track browser. Check **Date Added** and access to Custom Tags. **Year** and the audio file's creation date are separate fields. |
| No playlists or fewer than expected | Look for a tag such as `2026-02` under the exact category `Year-Month Added`. Check the **Genre** field and the report for name conflicts. |
| The track order looks wrong | Choose **#** ascending, then check the actual **Key** and **Energy** values. Rerun the builder after changing them. |
| A track appears in two months | Check for multiple monthly tags. Each one is used. Correct the tags and review previous playlist memberships separately. |
| `invalid config` mentioning the action name | Replace older ZIPs with the downloads above. The menu action uses `and` because Lexicon rejects `+` in action names. The playlist folder still uses `+`. |
| `An object could not be cloned` | Replace the older playlist ZIP, remove duplicate plugin copies, and restart Lexicon. The current build runs with `exclusive` set to `false`. If the error persists, check the log below. |

### Logs and bug reports

Look under your Lexicon documents folder. With the original ZIP names, the log files follow this layout.

```text
Lexicon/Plugins/Logs/
├── Year-Month-Added/
│   └── Year-Month Added.log
└── Year-Month-Added-Genre/
    └── Playlists - Year-Month Added and Genre.log
```

The playlist builder logs a start marker containing `(v2)`, the number of selected tracks and groups, and a final summary. Lexicon saves playlist edits after the script finishes, so check the following lines for save errors as well.

If you [open an issue](https://github.com/caiovlf/lexicon-dj-plugins/issues/new), include your Lexicon version, operating system, action name, steps to reproduce, expected result and actual result. A small example with fictional track names and a short, redacted log excerpt is usually enough.

### Updates and removal

Quit Lexicon, replace the old ZIP with the new copy under the same filename, then reopen the app. To uninstall, move the relevant ZIP out of the Plugins folder and restart Lexicon. Removing the ZIP leaves the tags, playlists and saved order in your library. Keep a database backup if you need to restore a previous state.

## Development

The ZIP files are ready to install. The source directories contain the same manifests and scripts in editable form.

| Component | Source | Tests |
| --- | --- | --- |
| Monthly tags | [yearmonth.add.js](./lexicon-year-month-added/yearmonth.add.js) | [yearmonth.test.mjs](./tests/yearmonth.test.mjs) |
| Monthly genre playlists | [yearmonth.playlists.js](./lexicon-year-month-genre/yearmonth.playlists.js) | [yearmonth-genre.test.mjs](./tests/yearmonth-genre.test.mjs) |

### Run the tests

Use Node.js 20 or newer from the repository root. No package installation is needed.

```sh
node --test
```

The tests run the actions against simulated Lexicon objects. They cover calendar validation, category isolation, repeated runs, name conflicts, missing metadata, all 24 Camelot positions and 10,000-track selections. They never open a live library. For an integration check, use the [worked example](#worked-example) in Lexicon, run both actions twice and confirm that the second pass adds no tags or memberships.

### Build the ZIPs

Run one of the following from the repository root. Each archive must contain the manifest and its action file at the top level. The action ID must match the JavaScript filename without `.js`.

<details>
<summary>Windows · PowerShell</summary>

```powershell
New-Item -ItemType Directory -Path outputs -Force | Out-Null
Compress-Archive -LiteralPath 'lexicon-year-month-added/config.json','lexicon-year-month-added/yearmonth.add.js' -DestinationPath 'outputs/Year-Month-Added.zip' -Force
Compress-Archive -LiteralPath 'lexicon-year-month-genre/config.json','lexicon-year-month-genre/yearmonth.playlists.js' -DestinationPath 'outputs/Year-Month-Added-Genre.zip' -Force
```

</details>

<details>
<summary>macOS or Linux · Shell with zip</summary>

```sh
mkdir -p outputs
zip -j outputs/Year-Month-Added.zip lexicon-year-month-added/config.json lexicon-year-month-added/yearmonth.add.js
zip -j outputs/Year-Month-Added-Genre.zip lexicon-year-month-genre/config.json lexicon-year-month-genre/yearmonth.playlists.js
```

</details>

For faster iteration, Lexicon supports loading plugin folders and reloading JavaScript before each run. See the [plugin development guide](https://www.lexicondj.com/docs/developers/plugin). Keep only one copy of each plugin ID active while testing.

### References

- [Lexicon plugin API and permissions](https://www.lexicondj.com/docs/developers/plugin) and [track and playlist fields](https://www.lexicondj.com/docs/developers/api)
- Lexicon's official examples for [adding Custom Tags](https://github.com/rekordcloud/lexicon-example-plugins/blob/main/customtags.add.js), [creating playlists](https://github.com/rekordcloud/lexicon-example-plugins/blob/main/playlist.create.js) and [updating playlist tracks](https://github.com/rekordcloud/lexicon-example-plugins/blob/main/playlist.tracks.js)
- [Mixxx key notation reference](https://manual.mixxx.org/2.5/en/chapters/appendix/mixxx_controls.html) and [Mixed In Key's Camelot overview](https://mixedinkey.com/integration/harmonic-mixing-101/)

These are independent community plugins for Lexicon DJ. Please use [GitHub Issues](https://github.com/caiovlf/lexicon-dj-plugins/issues) for support. The email in the plugin manifests is a placeholder.
