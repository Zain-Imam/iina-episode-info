<div align="center">

# Episode Info — IINA Plugin

**Episode and movie info from TMDB, shown as an overlay the moment you pause.<br>Subtitle search across three independent sources, one-click skipping of intros and credits,<br>and optional Simkl and AniList watch tracking.**

*Listed in [IINA's official community plugins directory](https://github.com/iina/iina#community-plugins).*

[![API Health](https://github.com/Zain-Imam/iina-episode-info/actions/workflows/api-health.yml/badge.svg)](https://github.com/Zain-Imam/iina-episode-info/actions/workflows/api-health.yml)

<br>

<img src="docs/architecture.svg" alt="How Episode Info works: IINA tells the plugin when you open a file or pause, the plugin talks to the sidebar and the overlay card, and looks things up on TMDB, three subtitle sites and three intro-timing databases; below, how the overlay appears on pause and how subtitles are found" width="100%">

<br><br>

[![Episode Info](https://img.shields.io/badge/IINA%20Plugin-Episode%20Info-1f6feb?style=for-the-badge&logo=apple&logoColor=white)](https://github.com/Zain-Imam/iina-episode-info)
[![Community Plugins](https://img.shields.io/badge/IINA%20Community%20Plugins-Listed-30363d?style=for-the-badge&logo=github&logoColor=white&labelColor=1f6feb)](https://github.com/iina/iina#community-plugins)

[![Release](https://img.shields.io/github/v/release/Zain-Imam/iina-episode-info?style=flat-square&color=58a6ff)](https://github.com/Zain-Imam/iina-episode-info/releases)
[![Downloads](https://img.shields.io/github/downloads/Zain-Imam/iina-episode-info/total?style=flat-square&color=7ee787)](https://github.com/Zain-Imam/iina-episode-info/releases)
[![TMDB](https://img.shields.io/badge/TMDB-01B4E4?style=flat-square&logo=themoviedatabase&logoColor=white)](https://www.themoviedb.org)
[![OpenSubtitles](https://img.shields.io/badge/OpenSubtitles-1B9C85?style=flat-square)](https://www.opensubtitles.com)
[![SubDL](https://img.shields.io/badge/SubDL-F0883E?style=flat-square)](https://subdl.com)
[![Wyzie Subs](https://img.shields.io/badge/Wyzie%20Subs-A371F7?style=flat-square)](https://sub.wyzie.io)
[![Simkl](https://img.shields.io/badge/Simkl-0B0F10?style=flat-square)](https://simkl.com)
[![AniList](https://img.shields.io/badge/AniList-02A9FF?style=flat-square&logo=anilist&logoColor=white)](https://anilist.co)
[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)](https://developer.mozilla.org/docs/Web/JavaScript)
[![macOS](https://img.shields.io/badge/macOS%2012%2B-000000?style=flat-square&logo=apple&logoColor=white)](https://www.apple.com/macos/)

**Only a free TMDB key required** · **No analytics, nothing collected** · **Auto-updates through IINA**

</div>

---

## Preview

<img width="800" height="493" alt="Episode Info demo" src="https://github.com/user-attachments/assets/976d7766-aa42-44e4-a451-21c6657c5f79" />

## Features

- **TMDB-powered episode & movie info** — search any title, see show name, episode title, code, air date, rating, synopsis, and poster
- **Auto-overlay on pause** — info card appears when you pause, vanishes when you resume
- **Automatic Lookup** *(experimental)* — identifies what's playing from its file name or link, so the card is ready without searching. Works with local files, Stremio, debrid links and most online links. When it isn't sure it never guesses: on pause it asks **Which episode is this?** and shows its best guesses
- **Watch tracking** — connect **Simkl** or **AniList** and what you finish is marked as watched there. Off until you connect an account
- **Five overlay themes** — Classic (full-width card), Compact (a single unobtrusive line), Poster Focus (a floating card led by the poster), Glass (a floating card in three styles: Frosted and Colorful fill it with the episode's own artwork, blurred; Clear is see-through), or Cinematic (no card: a dark gradient over the paused frame, a large title, progress and a Resume button)
- **Customizable overlay** — adjustable width, poster side, shade, vertical position (top / center / bottom) and pause delay, plus the cast and the next episode on the card if you want them
- **Skip intro, recap and credits** *(experimental)* — a button appears over the video when there is something to skip. No account or API key needed, but coverage depends on community-contributed data
- **Recent picks & recent searches** — reuse a recent show in one click, or re-run a recent search without retyping it
- **Per-URL memory** — once you identify a video, the show/episode is remembered against that file's URL. Re-open it later, even after restarting IINA, and your pick is restored automatically. Each URL keeps its own remembered identification
- **Three subtitle sources, independent** — OpenSubtitles, SubDL, and Wyzie Subs each with their own search cascade. Combining them dramatically improves coverage, especially for very recent episodes that haven't synced across all databases yet
- **opensubtitles.org website fallback** — one-click button opens the legacy site in your browser when API results are missing for fresh content. Pre-filtered by IMDB ID
- **Per-source manual search** — every subtitle source has its own custom search box, so you can search a different title or release name without losing your selected episode
- **Quick toggles** — show overlay on pause, sidebar dismiss button, one-click clear selection
- **Auto-updates** — install through IINA's plugin manager via GitHub releases and stay current

## Installation

### From GitHub (recommended — gets auto-updates)

1. Open IINA → Preferences → Plugins
2. Click **Install from GitHub...**
3. Enter: `Zain-Imam/iina-episode-info`
4. Click Install

### Manual

Download the latest `.iinaplgz` from [Releases](https://github.com/Zain-Imam/iina-episode-info/releases) and double-click it.

## Setup

### Required — TMDB API Key

1. Get a free key at [The Movie Database](https://www.themoviedb.org) → Settings → API → Developer
2. Open the **Episode Info** tab in IINA's sidebar
3. Paste your key and click Save

### Optional — Subtitle Sources

You can use any combination of the three sources. They search independently, so adding more sources just expands your coverage.

**OpenSubtitles** (5 downloads/day free, 10/day with login):
1. Register at [opensubtitles.com](https://www.opensubtitles.com) → My Account → API Consumers → Create consumer
2. Paste your API key in the sidebar under *Subtitles — OpenSubtitles*
3. Optionally sign in with your username and password for more downloads

**SubDL** (free, no payment):
1. Sign up at [subdl.com](https://subdl.com)
2. Go to [subdl.com/panel/api](https://subdl.com/panel/api) and copy your API key
3. Paste it in the sidebar under *Subtitles — SubDL*

**Wyzie Subs** (free, unlimited, no account needed):
1. Go to [sub.wyzie.io/redeem](https://sub.wyzie.io/redeem) and click Generate
2. Paste the key in the sidebar under *Subtitles — Wyzie Subs*

### Nothing to set up — Automatic Lookup *(experimental)*

Uses the same TMDB key. Turn on **Automatic Lookup** at the top of the sidebar; it is off until you do.

### Optional — Watch tracking

Open **Watch Tracking** in the sidebar and connect either service, or both. No password is ever typed into the plugin:

- **Simkl** (shows, anime and films) — click **Connect**. Simkl opens in your browser; approve it there (enter the code from the sidebar if it asks) and the sidebar connects by itself
- **AniList** (anime) — click **Connect**, authorize in your browser, then copy the code AniList shows and paste it into the sidebar. It lasts a year; the sidebar tells you when to connect again

### Nothing to set up — Skip Intro *(experimental)*

Skip intro works with no account and no API key. Open **Skip Intro & Credits** in the sidebar and turn it on.

> [!NOTE]
> **This feature is experimental and its coverage is still growing.**
>
> Timings are not something the plugin can calculate — they come from open, community-contributed databases, so **it will not work for every movie, show or episode**. Long-running and popular series are covered well; brand-new, niche or regional titles are often missing, and some shows have credits data but no intro. Anime is generally well covered thanks to AniSkip.
>
> These databases grow as people contribute to them, so an episode that finds nothing today may work later — press **Search again** in the sidebar to re-check. If nothing turns up, that episode simply isn't in any of them yet.

> [!TIP]
> OpenSubtitles' modern API sometimes lags days/weeks behind their legacy website for very recent episodes. The plugin shows a *"View on opensubtitles.org →"* button that opens the legacy site in your browser as a manual fallback.

## Usage

1. Open the Episode Info sidebar tab
2. Search for your show or movie and pick the episode
3. Pause the video — the info overlay appears after a short delay
4. Resume — overlay disappears automatically

The next time you open the same file or stream, your identification is restored automatically — no need to search again.

### Automatic Lookup *(experimental)*

With **Automatic Lookup** on, a file you haven't identified yourself is looked up as soon as it opens, and the card is marked **Found automatically**. Pause, and the overlay is there.

- **Where the name comes from** — the file name, the link, the folder it sits in (`Show/Season 1/01.mkv`), the title stored in the file, or, for Stremio torrents, Stremio's own streaming server on your Mac. Links that hide the name (TorBox and other debrid or cloud links) are named by the server itself, the way a download would be. Links that carry an IMDb id (such as Comet's) are matched exactly
- **Only what it can confirm** — the title must match TMDB (or its original or alternative title), the year must agree, the episode must exist, and the video's length must fit. A title on its own, with no year or episode, is only matched to a well-known film whose length is right and that no other film or show shares its name with. Shows or films that share a name with nothing to tell them apart, trailers, samples, clips, live streams and names with nothing in them all stay unidentified
- **Episode titles and anime numbers** — `Breaking Bad - Felina` is found when the show has exactly one episode by that name, and anime numbered from the first episode (`One Piece - 1089`) when the number is past the end of any single season
- **Not sure? It asks** — when you pause, a small **Which episode is this?** (or **Which film is this?**) appears in the middle of the video. Click it to see its best guesses with their posters and pick one; it's saved as your own pick. **Not now** leaves that file alone until IINA restarts, and **Ask when unsure** under Automatic Lookup turns the question off
- **Or one click in the sidebar** — it also searches for what it found, so you only pick the right result. For a show, picking it opens the file's own episode
- **Wrong?** — press **Not right? Search** on the card. That file won't be guessed again, the search runs for you, and the pick you make instead is remembered as yours
- **Your picks always win** — a file you identified yourself is never looked up, and matches never appear in Recent Picks
- **Quick on the next episode** — TMDB answers are kept on your Mac for a day to a week, so the rest of a season needs almost no requests

> [!NOTE]
> **This feature is experimental.** A file name is only a hint, so it won't recognise everything: badly named files, anime numbers that could belong to more than one season (`Naruto Shippuden - 15`) and links that carry no name at all are left for you to search. It is built to show nothing rather than the wrong episode.

### Skipping intros and credits

Turn on **Skip Intro & Credits** in the sidebar. When playback reaches an intro, recap or the closing credits, a button appears in the corner of the video:

- **Click it**, or press **⌥S** (Option-S), or use *Plugins → Skip Intro / Recap / Credits*
- It never seeks on its own — ignore it and it fades away by itself
- No button appeared? Press **Search again** in the sidebar to look once more

Timings come first from the chapter markers inside your video file, which are exact and need no internet. If the file has none, three free databases — **IntroDB**, **TheIntroDB** and **SkipDB** — are asked at once, and where several agree, that agreement is preferred. Coverage is good for popular shows and thinner for very new or niche ones; the sidebar shows what was found.

### Watch tracking

With an account connected, **Watch Tracking** shows what's playing and whether it's watched there: Simkl's watched or not, AniList's progress (*4 of 28 watched*).

- **Marked when you finish** — at the point set by **Watched at** (95% unless you move the slider, anywhere from 50% to 100%), the episode or film is marked watched and IINA shows *Marked as watched on Simkl*. Simkl also hears when you play and pause, so it shows what you're watching now
- **By hand** — **Mark as watched** and **Unwatch** work any time. Turn off **Mark as watched when I finish** and nothing is sent unless you press them
- **Only what's certain** — a file that isn't identified for sure is never sent anywhere
- **AniList never goes backwards** — rewatching an earlier episode leaves your progress alone, the last episode completes the show, and a show on your Dropped list is left as it is. Anything that isn't anime is skipped
- **Unwatch** puts back what was there before: AniList's old progress, and a film back on Simkl's Plan to watch

### Recent picks and recent searches

Under the search box you'll find:

- **Recent Searches** — your last 5 search terms as chips. Click one to run that search again, which is the quick way to get from one episode to the next
- **Recent Picks** — the last 5 shows or movies you identified. Click one to apply it to whatever is playing now. Use ★ to pin a favourite so it never ages out, or × to remove it

Both are stored only on your Mac.

### Customizing the overlay

The sidebar has controls for:
- **Show Overlay on Pause** — toggle the overlay entirely on/off
- **Overlay Shade** — adjust background darkness (0–100%)
- **Overlay Position** — anchor the card to the top, center, or bottom of the video
- **Theme** — Classic, Compact, Poster Focus, Glass or Cinematic. Glass has a **Style**: **Frosted** (the poster, blurred and dark), **Colorful** (blurred and bright) or **Clear** (see-through). Cinematic has its own switches: **Synopsis**, **Artwork** (the poster beside the title) and **Controls** (Resume and progress); there the Shade slider sets the gradient, and Up next waits behind a button so it never spoils anything
- **Width** — anything from 40% of the window to full width, for every theme. **Auto** goes back to the theme's own width
- **Poster** — **Left** or **Right** for the poster. **Auto** keeps each theme's own side: right in Classic, left in Poster Focus and Glass
- **Pause Delay** — change how many seconds to wait after pausing before the overlay appears
- **On the card** — **Cast** shows up to four of the cast with their photos, **Up next** the next episode and when it airs. Both are off until you turn them on, and Compact, being a single line, shows neither
- **Clear selection** — forget the saved identification for the current video so you can re-identify it

All of these settings persist across IINA restarts.

## Privacy

This plugin only contacts:
- `api.themoviedb.org` / `image.tmdb.org` — for episode/movie info, posters and cast photos
- `api.opensubtitles.com` — for subtitle search/download (optional)
- `api.subdl.com` / `dl.subdl.com` — for subtitle search/download (optional)
- `sub.wyzie.ru` / `sub.wyzie.io` — for subtitle search (optional)
- `api.introdb.app` / `api.theintrodb.org` / `api.skipdb.tv` — for intro and credit timings (only when Skip Intro is on)
- `arm.haglund.dev` / `api.aniskip.com` — to look up anime openings and endings (only when Skip Intro is on)
- `api.simkl.com` / `graphql.anilist.co` — for watch tracking, only once you connect an account. AniList is also asked how a split anime season is numbered, so skip times come from the right part
- `simkl.com` / `anilist.co` — open in your browser, never in the plugin, when you connect an account
- `127.0.0.1` / `localhost` — Stremio's streaming server on your own Mac, to read the file name of a torrent you're streaming (only when Automatic Lookup is on). This never leaves your Mac
- the server you're already streaming from — only when Automatic Lookup is on and the link doesn't show the file's name: one request for its name, headers only, nothing downloaded

All API keys are stored locally in IINA's sandboxed WebView and never shared. Simkl and AniList sign-ins are kept in the plugin's own preferences on your Mac and only ever sent to Simkl or AniList. Automatic Lookup's TMDB cache stays in the plugin's own data folder on your Mac. No analytics of any kind.

## Requirements

- IINA 1.4.0 or later
- macOS 12 or later
- Free TMDB API key ([get one here](https://www.themoviedb.org/settings/api))

## Changelog

See the [Releases page](https://github.com/Zain-Imam/iina-episode-info/releases) for the full version history and detailed release notes.

The Cinematic theme is adapted from [RishikeshSreekumar's fork](https://github.com/RishikeshSreekumar/iina-episode-info).
