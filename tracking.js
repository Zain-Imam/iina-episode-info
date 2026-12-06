// Watch tracking for Simkl and AniList, idle until an account is connected
// Simkl gets live play/pause/stop, its list syncs at most every 15 min

var SIMKL_CLIENT_ID = "7a6485821174aef9b09dbf7d38308c0e78e3a155bdc97b1cccc1a3f63c5b21c7";
var ANILIST_CLIENT_ID = "59157";
var SIMKL_API = "https://api.simkl.com";
var ANILIST_API = "https://graphql.anilist.co";
var DEVICE_GRANT = "urn:ietf:params:oauth:grant-type:device_code";
var LIST_EVERY_MS = 15 * 60 * 1000;
var TICK_MS = 5000;
// Another window already marked it: not again for a while
var MARK_AGAIN_MS = 6 * 3600 * 1000;

module.exports = function createTracking(env) {
  var state = {
    info: null,          // what's playing, once known for sure
    key: "",             // movie:603 or tv:1396:1:5
    done: false,         // marked as watched for this file
    reported: "",        // the last scrobble sent: start or pause
    reportTimer: null,
    tick: null,
    pos: 0, dur: 0,
    paused: true,
    simklDevice: null,   // { device, code, url, until, every, timer }
    simklError: "",
    anilistWaiting: false,
    anilistError: "",
    anilist: null,       // AniList's view of what's playing
    anilistFor: "",
    note: "",
    busy: false
  };

  // Preferences, shared by every IINA window

  function pref(k) {
    var v;
    try { v = env.prefs.get(k); } catch (e) { v = undefined; }
    return v == null ? "" : v;
  }
  function setPref(k, v) {
    try { env.prefs.set(k, v); env.prefs.sync(); } catch (e) { env.log("Tracking: can't save " + k); }
  }
  function json(k) {
    var v = pref(k);
    if (!v) return null;
    try { return typeof v === "string" ? JSON.parse(v) : v; } catch (e) { return null; }
  }
  function setJson(k, v) { setPref(k, v ? JSON.stringify(v) : ""); }

  function simkl() { var s = json("track.simkl"); return s && s.token ? s : null; }
  function anilist() { var a = json("track.anilist"); return a && a.token ? a : null; }
  function anyAccount() { return !!(simkl() || anilist()); }
  function autoOn() { return String(pref("track.auto")) !== "false"; }
  function percentPoint() {
    var p = parseInt(pref("track.percent"), 10);
    return isNaN(p) ? 95 : Math.max(50, Math.min(100, p));
  }

  // Requests

  function errCode(e) { return e && typeof e.statusCode === "number" ? e.statusCode : 0; }
  function errData(e) { return (e && e.data) || {}; }

  function simklParams(extra) {
    var p = { client_id: SIMKL_CLIENT_ID, "app-name": "episodeinfo", "app-version": env.version };
    Object.keys(extra || {}).forEach(function (k) { p[k] = String(extra[k]); });
    return p;
  }
  function simklHeaders(token, isJson) {
    var h = { "User-Agent": env.userAgent, "simkl-api-key": SIMKL_CLIENT_ID, "Accept": "application/json" };
    if (token) h["Authorization"] = "Bearer " + token;
    if (isJson) h["Content-Type"] = "application/json";
    return h;
  }
  // Sign-in calls are forms
  function simklOauth(path, form) {
    return env.withTimeout(env.http.post(SIMKL_API + path, {
      headers: { "User-Agent": env.userAgent, "Accept": "application/json" }, data: form
    }), 15000, "Simkl");
  }

  // Renew an hour before expiry, sign out if refused
  async function simklToken() {
    var s = simkl();
    if (!s) throw new Error("not connected");
    if (s.expires && Date.now() > s.expires - 3600 * 1000) await simklRenew();
    s = simkl();
    if (!s) throw new Error("not connected");
    return s.token;
  }
  async function simklRenew() {
    var s = simkl();
    if (!s || !s.refresh) { forgetSimkl("Simkl signed you out, connect again"); throw new Error("signed out"); }
    try {
      var r = await simklOauth("/oauth2/token", { grant_type: "refresh_token", client_id: SIMKL_CLIENT_ID, refresh_token: s.refresh });
      saveSimklTokens(r.data || {}, s.user);
    } catch (e) {
      var c = errCode(e);
      if (c === 400 || c === 401) forgetSimkl("Simkl signed you out, connect again");
      throw e;
    }
  }
  function saveSimklTokens(d, user) {
    var old = simkl() || {};
    setJson("track.simkl", {
      token: d.access_token, refresh: d.refresh_token || old.refresh || "",
      expires: Date.now() + (Number(d.expires_in) || 604800) * 1000, user: user || old.user || ""
    });
  }

  // A token Simkl no longer takes is renewed once
  async function simklCall(method, path, body, params) {
    var send = async function () {
      var token = await simklToken();
      var o = { params: simklParams(params), headers: simklHeaders(token, !!body) };
      if (body) o.data = body;
      return env.withTimeout(env.http[method](SIMKL_API + path, o), 15000, "Simkl");
    };
    try { return await send(); }
    catch (e) {
      if (errCode(e) !== 401) throw e;
      await simklRenew();
      return send();
    }
  }
  // Simkl allows a write a second and sometimes locks for 20 s, so retry once
  // 409 on anything but a stop: already done
  async function simklWrite(path, body, params) {
    try { return await simklCall("post", path, body, params); }
    catch (e) {
      if (errCode(e) === 409 && path !== "/scrobble/stop") return null;
      var limited = errCode(e) === 429 || (errCode(e) === 400 && /RATE_LIMIT/.test(JSON.stringify(errData(e))));
      if (!limited) throw e;
      await new Promise(function (r) { env.setTimeout(r, 21000); });
      return simklCall("post", path, body, params);
    }
  }

  async function anilistCall(query, variables) {
    var a = anilist();
    if (!a) throw new Error("not connected");
    try {
      var r = await env.withTimeout(env.http.post(ANILIST_API, {
        headers: { "Content-Type": "application/json", "Accept": "application/json", "Authorization": "Bearer " + a.token },
        data: { query: query, variables: variables || {} }
      }), 15000, "AniList");
      var body = r.data || {};
      if (body.errors && body.errors.length && !body.data) throw { statusCode: 400, data: body };
      return body.data || {};
    } catch (e) {
      var c = errCode(e), msg = JSON.stringify(errData(e));
      if (c === 401 || (c === 400 && /invalid token|unauthorized/i.test(msg))) forgetAnilist("AniList signed you out, connect again");
      throw e;
    }
  }

  function why(e, service) {
    var c = errCode(e);
    if (c === 429) return service + " is busy, try again in a minute";
    if (c >= 500) return service + " isn't answering right now";
    if (c) return service + " said no (" + (e.reason || c) + ")";
    return "Couldn't reach " + service;
  }

  // Keys: movie:603, tv:1396:1:5, and tv:1396 for a whole show done

  function keyOf(info) {
    if (!info || !info.tmdbId) return "";
    if (info.isMovie) return "movie:" + info.tmdbId;
    if (info.season == null || info.episode == null) return "";
    return "tv:" + info.tmdbId + ":" + info.season + ":" + info.episode;
  }
  function covers(keys, key) {
    if (!keys || !key) return false;
    if (keys.indexOf(key) >= 0) return true;
    var p = key.split(":");
    return p.length === 4 && keys.indexOf("tv:" + p[1]) >= 0;
  }

  function media(info) {
    var m = { title: info.isMovie ? (info.epTitle || "") : (info.showTitle || ""), ids: { tmdb: String(info.tmdbId) } };
    var y = /^\d{4}/.exec(String(info.isMovie ? (info.airDate || info.code || "") : ""));
    if (y) m.year = Number(y[0]);
    var imdb = info.isMovie ? info.imdbId : info.parentImdbId;
    if (imdb) m.ids.imdb = String(imdb);
    return m;
  }

  function historyBody(info, add) {
    var at = new Date().toISOString();
    if (info.isMovie) {
      var movie = { ids: { tmdb: Number(info.tmdbId) } };
      if (add) movie.watched_at = at;
      return { movies: [movie] };
    }
    var ep = { number: Number(info.episode) };
    if (add) ep.watched_at = at;
    return { shows: [{ ids: { tmdb: Number(info.tmdbId) }, seasons: [{ number: Number(info.season), episodes: [ep] }] }] };
  }

  // Simkl's watched list, kept here

  function simklList() { return json("track.simklList") || { keys: [], listed: {}, activity: "", at: 0 }; }

  function text(o, k) {
    if (!o || o[k] == null) return null;
    var v = String(o[k]).trim();
    return v ? v : null;
  }
  function isTime(v) { return !!v && /^\d{4}-\d{2}-\d{2}T/.test(v); }
  function tmdbOf(m) { var t = text(m && m.ids, "tmdb"); return t && t !== "0" ? t : null; }

  // Watched films, watched episodes and completed shows
  function watchedKeys(items) {
    var keys = [];
    ["movies", "shows", "anime"].forEach(function (type) {
      (items && items[type] || []).forEach(function (entry) {
        if (!entry) return;
        var completed = text(entry, "status") === "completed";
        var film = type === "movies" || (type === "anime" && text(entry, "anime_type") === "movie");
        var m = entry.movie || entry.show;
        var tmdb = tmdbOf(m);
        if (!tmdb) return;
        if (film) {
          if (completed || isTime(text(entry, "last_watched_at"))) keys.push("movie:" + tmdb);
          return;
        }
        if (completed) keys.push("tv:" + tmdb);
        (entry.seasons || []).forEach(function (season) {
          (season && season.episodes || []).forEach(function (ep) {
            if (!ep || !isTime(text(ep, "watched_at"))) return;
            // Anime has its own numbering, TVDB's matches TMDB
            var s = text(ep.tvdb, "season") || text(season, "number");
            var n = text(ep.tvdb, "episode") || text(ep, "number");
            if (s && n) keys.push("tv:" + tmdb + ":" + s + ":" + n);
          });
        });
      });
    });
    return keys;
  }
  // Films on Plan to watch or Dropped, so Unwatch can put them back
  function listedFilms(items) {
    var listed = {};
    ["movies", "anime"].forEach(function (type) {
      (items && items[type] || []).forEach(function (entry) {
        if (!entry || (type === "anime" && text(entry, "anime_type") !== "movie")) return;
        var status = text(entry, "status");
        var tmdb = tmdbOf(entry.movie || entry.show);
        if (tmdb && (status === "plantowatch" || status === "dropped" || status === "notinteresting") && !isTime(text(entry, "last_watched_at"))) {
          listed["movie:" + tmdb] = status === "plantowatch" ? status : "dropped";
        }
      });
    });
    return listed;
  }

  var listing = null;
  // Only when Simkl says something changed, as Simkl asks
  function refreshSimklList(force) {
    if (!simkl()) return Promise.resolve();
    var cache = simklList();
    if (!force && Date.now() - (cache.at || 0) < LIST_EVERY_MS) return Promise.resolve();
    if (listing) return listing;
    listing = (async function () {
      try {
        var act = await simklCall("get", "/sync/activities");
        var all = text(act.data || {}, "all");
        if (all && all === cache.activity && cache.at) {
          cache.at = Date.now();
          setJson("track.simklList", cache);
          return;
        }
        var r = await simklCall("get", "/sync/all-items", null,
          { extended: "full_anime_seasons", episode_watched_at: "yes", episode_tvdb_id: "yes", include_all_episodes: "yes" });
        setJson("track.simklList", { keys: watchedKeys(r.data || {}), listed: listedFilms(r.data || {}), activity: all || "", at: Date.now() });
      } catch (e) {
        if (simkl()) state.simklError = why(e, "Simkl");
        env.log("Tracking: Simkl list failed: " + env.errStr(e));
      } finally {
        listing = null;
      }
    })();
    return listing;
  }

  // Show our change now, the next sync confirms it
  function followChange(key, watched) {
    var cache = simklList();
    var keys = cache.keys || [];
    if (watched) { if (keys.indexOf(key) < 0) keys.push(key); }
    else {
      keys = keys.filter(function (k) { return k !== key; });
      var p = key.split(":");
      if (p.length === 4) keys = keys.filter(function (k) { return k !== "tv:" + p[1]; });
    }
    cache.keys = keys;
    cache.activity = "";
    setJson("track.simklList", cache);
  }

  // AniList's entry for what's playing

  async function loadAnilist(info) {
    var key = keyOf(info);
    if (!anilist() || !key) return;
    state.anilistFor = key;
    try {
      var ids = info;
      if (!(info.isMovie ? info.imdbId : info.parentImdbId)) ids = await env.imdbIds(info);
      var imdb = ids && (info.isMovie ? ids.imdbId : ids.parentImdbId);
      var entry = imdb ? await env.animeEntryFor(imdb, info.isMovie ? 1 : info.season, info.isMovie ? 1 : info.episode) : null;
      if (state.anilistFor !== key) return;
      if (!entry || !entry.anilist) {
        state.anilist = { skip: entry ? "Not on AniList" : "Not anime, skipped" };
        return push();
      }
      var d = await anilistCall("query($id:Int){Media(id:$id,type:ANIME){id episodes title{userPreferred} mediaListEntry{id status progress}}}", { id: Number(entry.anilist) });
      if (state.anilistFor !== key) return;
      var m = d.Media || {};
      var le = m.mediaListEntry || null;
      state.anilist = { id: Number(entry.anilist), episode: entry.episode, total: m.episodes || 0,
        progress: le ? le.progress || 0 : 0, status: le ? le.status : null, entryId: le ? le.id : null };
      state.anilistError = "";
    } catch (e) {
      if (state.anilistFor !== key) return;
      state.anilist = null;
      if (anilist()) state.anilistError = why(e, "AniList");
      env.log("Tracking: AniList read failed: " + env.errStr(e));
    }
    push();
  }

  function anilistWatched(a) {
    return !!a && !a.skip && (a.status === "COMPLETED" || (a.progress || 0) >= a.episode);
  }

  // Never lowers progress or touches Dropped, the last episode completes it
  async function anilistMark(marks) {
    var a = state.anilist;
    if (!a || a.skip || !anilist()) return "";
    if (a.status === "DROPPED") { state.note = "AniList: on your Dropped list, left alone"; return ""; }
    if (anilistWatched(a)) return "";
    var status = a.total && a.episode >= a.total ? "COMPLETED" : (a.status === "REPEATING" ? "REPEATING" : "CURRENT");
    var prev = { progress: a.progress, status: a.status, entryId: a.entryId };
    var d = await anilistCall("mutation($id:Int,$p:Int,$s:MediaListStatus){SaveMediaListEntry(mediaId:$id,progress:$p,status:$s){id progress status}}",
      { id: a.id, p: a.episode, s: status });
    var saved = d.SaveMediaListEntry || {};
    marks.anilist = { id: a.id, prev: prev };
    state.anilist = Object.assign({}, a, { progress: saved.progress != null ? saved.progress : a.episode, status: saved.status || status, entryId: saved.id || a.entryId });
    return "AniList";
  }

  async function anilistUnwatch(mark) {
    var a = state.anilist;
    if (!a || a.skip || !anilist()) return;
    var prev = mark && mark.anilist && mark.anilist.id === a.id ? mark.anilist.prev : null;
    if (prev && !prev.status && a.entryId) {
      await anilistCall("mutation($id:Int){DeleteMediaListEntry(id:$id){deleted}}", { id: a.entryId });
      state.anilist = Object.assign({}, a, { progress: 0, status: null, entryId: null });
      return;
    }
    var back = prev ? prev.progress : Math.max(0, a.episode - 1);
    var status = prev ? prev.status : "CURRENT";
    var d = await anilistCall("mutation($id:Int,$p:Int,$s:MediaListStatus){SaveMediaListEntry(mediaId:$id,progress:$p,status:$s){id progress status}}",
      { id: a.id, p: back, s: status });
    var saved = d.SaveMediaListEntry || {};
    state.anilist = Object.assign({}, a, { progress: saved.progress != null ? saved.progress : back, status: saved.status || status });
  }

  // Simkl refuses a stop for an hour after the last one, even if unwatched since (409),
  // and for anime split in parts (404), where a plain mark still works
  async function simklStop(info, progress, key) {
    try { await simklWrite("/scrobble/stop", scrobbleBody(info, progress), { min_progress: percentPoint() }); return; }
    catch (e) {
      var c = errCode(e);
      if (c !== 404 && c !== 409) throw e;
      // IINA drops array bodies, so /sync/watched is out: read the list instead
      if (c === 409) { await refreshSimklList(true); if (covers(simklList().keys, key)) return; }
    }
    await simklWrite("/sync/history", historyBody(info, true));
  }

  // What this file was marked as, shared by every window

  function marks() { return json("track.marks") || {}; }
  function saveMark(key, m) {
    var all = marks();
    m.at = Date.now();
    all[key] = m;
    var keys = Object.keys(all).sort(function (a, b) { return all[b].at - all[a].at; });
    keys.slice(100).forEach(function (k) { delete all[k]; });
    setJson("track.marks", all);
  }
  function forgetMark(key) {
    var all = marks();
    if (all[key]) { delete all[key]; setJson("track.marks", all); }
  }

  // Marking and unmarking

  async function markWatched(how) {
    var info = state.info, key = state.key;
    if (!info || !key || state.busy) return;
    var progress = Math.round(currentPercent(how !== "end") * 100) / 100;
    // Ending within a tick of the end is finishing it
    if (how === "end") progress = Math.max(progress, percentPoint());
    state.busy = true;
    state.done = true;
    state.note = "";
    // The session ends here, so nothing else reports on it
    var session = how !== "button" && state.reported;
    state.reported = "";
    if (state.reportTimer) { env.clearTimeout(state.reportTimer); state.reportTimer = null; }
    push();
    var done = [], m = {};
    if (simkl()) {
      try {
        m.simklList = simklList().listed ? simklList().listed[key] || null : null;
        // Close the session at the user's threshold, not Simkl's 80%
        if (session) {
          await simklStop(info, progress, key);
        } else {
          await simklWrite("/sync/history", historyBody(info, true));
        }
        followChange(key, true);
        m.simkl = true;
        done.push("Simkl");
        state.simklError = "";
      } catch (e) {
        state.simklError = why(e, "Simkl");
        env.log("Tracking: Simkl mark failed: " + env.errStr(e));
      }
    }
    if (anilist()) {
      try {
        if (!state.anilist && state.anilistFor !== key) await loadAnilist(info);
        if (await anilistMark(m)) { done.push("AniList"); state.anilistError = ""; }
      } catch (e) {
        state.anilistError = why(e, "AniList");
        env.log("Tracking: AniList mark failed: " + env.errStr(e));
      }
    }
    if (done.length) {
      saveMark(key, m);
      env.osd("Marked as watched on " + done.join(" and "));
    } else if (state.key === key && how === "button") {
      state.done = false;
    }
    state.busy = false;
    push();
  }

  async function unwatch() {
    var info = state.info, key = state.key;
    if (!info || !key || state.busy) return;
    state.busy = true;
    state.note = "";
    push();
    var mark = marks()[key] || null;
    if (simkl()) {
      try {
        await simklWrite("/sync/history/remove", historyBody(info, false));
        // Simkl's remove clears every list, so put the film back where it was
        if (info.isMovie && mark && mark.simklList) {
          await new Promise(function (r) { env.setTimeout(r, 1500); });
          await simklWrite("/sync/add-to-list", { movies: [{ to: mark.simklList, ids: { tmdb: String(info.tmdbId) } }] });
        }
        followChange(key, false);
        state.simklError = "";
      } catch (e) {
        state.simklError = why(e, "Simkl");
        env.log("Tracking: Simkl unwatch failed: " + env.errStr(e));
      }
    }
    if (anilist()) {
      try { await anilistUnwatch(mark); state.anilistError = ""; }
      catch (e) { state.anilistError = why(e, "AniList"); env.log("Tracking: AniList unwatch failed: " + env.errStr(e)); }
    }
    forgetMark(key);
    // Unwatched on purpose: not marked again while it plays
    if (state.key === key) state.done = true;
    state.busy = false;
    push();
  }

  // Simkl hears play and pause as they happen

  function scrobbleBody(info, progress) {
    var b = { progress: progress };
    if (info.isMovie) b.movie = media(info);
    else { b.show = media(info); b.episode = { season: Number(info.season), number: Number(info.episode) }; }
    return b;
  }

  // On file change mpv already reports the next file, use the last reading
  function currentPercent(fresh) {
    if (fresh !== false) sample();
    return state.dur > 0 ? Math.max(0, Math.min(100, 100 * state.pos / state.dur)) : 0;
  }

  function sample() {
    var p = env.mpvNumber("time-pos"), d = env.mpvNumber("duration");
    if (d > 0) state.dur = d;
    if (p >= 0 && isFinite(p)) state.pos = p;
  }

  // A second start opens a new viewing, so a quick pause and play send one
  function report(action) {
    if (!simkl() || !autoOn() || !state.info || state.done) return;
    if (state.reportTimer) env.clearTimeout(state.reportTimer);
    state.reportTimer = env.setTimeout(function () {
      state.reportTimer = null;
      if (!state.info || state.done || action === state.reported) return;
      if (action === "pause" && !state.reported) return;
      sendReport(action, state.info);
    }, 1500);
  }
  function sendReport(action, info, fresh) {
    state.reported = action;
    var progress = Math.round(currentPercent(fresh) * 100) / 100;
    simklCall("post", "/scrobble/" + action, scrobbleBody(info, progress)).then(null, function (e) {
      env.log("Tracking: Simkl " + action + " failed: " + env.errStr(e));
    });
  }

  // The watched point, checked every few seconds while playing

  function checkPoint(ending) {
    if (!state.info || state.done || !autoOn() || !anyAccount()) return false;
    var pct = currentPercent(!ending);
    // At the end the last sample can be a few seconds short
    var near = ending && state.dur > 0 && state.dur - state.pos <= (TICK_MS / 1000) * 2 + 1;
    if (pct < percentPoint() && !near) return false;
    markWatched(ending ? "end" : "auto");
    return true;
  }

  function startTick() {
    if (state.tick || !state.info || !anyAccount() || !autoOn()) return;
    state.tick = env.setInterval(function () { if (!state.paused) checkPoint(false); }, TICK_MS);
  }
  function stopTick() {
    if (state.tick) { env.clearInterval(state.tick); state.tick = null; }
  }

  // Leaving a file short of the point: Simkl keeps where it got to
  function leaveFile() {
    var finished = state.info && !state.done ? checkPoint(true) : false;
    if (state.reportTimer) { env.clearTimeout(state.reportTimer); state.reportTimer = null; }
    if (!finished && state.reported && state.info && !state.done) sendReport("pause", state.info, false);
    state.reported = "";
    stopTick();
  }

  // Connecting

  async function connectSimkl() {
    cancelSimkl();
    state.simklError = "";
    try {
      var r = await simklOauth("/oauth2/device", { client_id: SIMKL_CLIENT_ID, scope: "media:read media:write" });
      var d = r.data || {};
      if (!d.device_code || !d.user_code) throw new Error("no code");
      state.simklDevice = { device: d.device_code, code: d.user_code,
        url: d.verification_uri_complete || d.verification_uri || "https://simkl.com/pin",
        until: Date.now() + (Number(d.expires_in) || 900) * 1000, every: Math.max(5, Number(d.interval) || 5), timer: null };
      env.open(state.simklDevice.url);
      pollSimkl();
    } catch (e) {
      state.simklError = "Couldn't start connecting to Simkl. Try again.";
      env.log("Tracking: Simkl device code failed: " + env.errStr(e));
    }
    push();
  }

  function pollSimkl() {
    var dev = state.simklDevice;
    if (!dev) return;
    dev.timer = env.setTimeout(async function () {
      if (state.simklDevice !== dev) return;
      if (Date.now() > dev.until) {
        state.simklDevice = null;
        state.simklError = "The code ran out. Connect again for a new one.";
        return push();
      }
      try {
        var r = await simklOauth("/oauth2/token", { grant_type: DEVICE_GRANT, client_id: SIMKL_CLIENT_ID, device_code: dev.device });
        if (state.simklDevice !== dev) return;
        state.simklDevice = null;
        saveSimklTokens(r.data || {}, "");
        await simklUser();
        env.log("Tracking: Simkl connected");
        push();
        refreshSimklList(true).then(push, push);
        resumeForFile();
      } catch (e) {
        if (state.simklDevice !== dev) return;
        var err = String(errData(e).error || "");
        if (err === "slow_down") dev.every += 5;
        if (err === "expired_token" || err === "access_denied") {
          state.simklDevice = null;
          state.simklError = err === "access_denied" ? "Simkl wasn't allowed. Connect again if you want it." : "The code ran out. Connect again for a new one.";
          return push();
        }
        pollSimkl();
      }
    }, dev.every * 1000);
  }

  function cancelSimkl() {
    if (state.simklDevice && state.simklDevice.timer) env.clearTimeout(state.simklDevice.timer);
    state.simklDevice = null;
  }

  async function simklUser() {
    try {
      var r = await simklCall("post", "/users/settings", {});
      var name = text((r.data || {}).user, "name");
      var s = simkl();
      if (s && name) { s.user = name; setJson("track.simkl", s); }
    } catch (e) { /* the name is only shown here */ }
  }

  function forgetSimkl(why) {
    cancelSimkl();
    setPref("track.simkl", "");
    setPref("track.simklList", "");
    state.reported = "";
    state.simklError = why || "";
    push();
  }

  function disconnectSimkl() {
    var s = simkl();
    forgetSimkl("");
    if (s) simklOauth("/oauth2/revoke", { client_id: SIMKL_CLIENT_ID, token: s.token }).then(null, function () {});
    afterAccounts();
  }

  function connectAnilist() {
    state.anilistWaiting = true;
    state.anilistError = "";
    env.open("https://anilist.co/api/v2/oauth/authorize?client_id=" + ANILIST_CLIENT_ID + "&response_type=token");
    push();
  }

  // The code AniList shows, or the whole link it was in
  async function anilistCode(d) {
    var raw = String((d && d.code) || "").trim();
    var m = /access_token=([^&\s]+)/.exec(raw);
    var token = m ? m[1] : raw.replace(/\s+/g, "");
    if (!token || token.length < 20) { state.anilistError = "That doesn't look like AniList's code. Copy all of it."; return push(); }
    var exp = Number(d && d.exp) || 0;
    setJson("track.anilist", { token: token, user: "", expires: exp ? exp * 1000 : 0 });
    try {
      var v = await anilistCall("query{Viewer{id name}}", {});
      var a = anilist();
      if (a) { a.user = (v.Viewer && v.Viewer.name) || ""; setJson("track.anilist", a); }
      state.anilistWaiting = false;
      state.anilistError = "";
      env.log("Tracking: AniList connected");
      resumeForFile();
    } catch (e) {
      setPref("track.anilist", "");
      state.anilistError = errCode(e) === 400 || errCode(e) === 401 ? "AniList didn't accept that code. Connect again." : why(e, "AniList");
    }
    push();
  }

  function forgetAnilist(why) {
    setPref("track.anilist", "");
    state.anilist = null;
    state.anilistFor = "";
    state.anilistError = why || "";
    push();
  }

  function disconnectAnilist() {
    state.anilistWaiting = false;
    forgetAnilist("");
    afterAccounts();
  }

  function afterAccounts() {
    if (!anyAccount()) { stopTick(); state.done = false; }
    push();
  }

  // After connecting mid-file: read what's playing and follow it
  function resumeForFile() {
    if (!state.info) return;
    if (anilist() && !state.anilist) loadAnilist(state.info);
    startTick();
    if (!state.paused) report("start");
  }

  // The sidebar's view

  function view() {
    var s = simkl(), a = anilist();
    var out = {
      simkl: { connected: !!s, user: s ? s.user || "" : "", error: state.simklError,
               connecting: state.simklDevice ? { code: state.simklDevice.code, url: state.simklDevice.url, until: state.simklDevice.until } : null },
      anilist: { connected: !!a, user: a ? a.user || "" : "", waiting: state.anilistWaiting && !a, error: state.anilistError,
                 expiresSoon: !!(a && a.expires && a.expires - Date.now() < 14 * 86400 * 1000) },
      auto: autoOn(), percent: percentPoint(), now: null
    };
    if (!s && !a) return out;
    if (!state.info) { out.now = { ready: false }; return out; }
    var info = state.info;
    var now = { ready: true, busy: state.busy, note: state.note,
      title: info.isMovie ? (info.epTitle || "") : (info.showTitle || ""),
      line: info.isMovie ? [String(info.airDate || "").slice(0, 4), "Film"].filter(Boolean).join(" · ") : [info.code, info.epTitle].filter(Boolean).join(" · ") };
    var watched = [];
    if (s) {
      var w = covers(simklList().keys, state.key);
      now.simkl = { watched: w, text: w ? "Watched" : (simklList().at ? "Not watched yet" : "Checking…"),
        link: "https://simkl.com/search/?type=" + (info.isMovie ? "movies" : "tv") + "&q=" + encodeURIComponent(now.title) };
      watched.push(w);
    }
    if (a) {
      var al = state.anilist;
      if (!al) now.anilist = { text: state.anilistError ? "Couldn't check" : "Checking…" };
      else if (al.skip) now.anilist = { text: al.skip, skip: true };
      else {
        var aw = anilistWatched(al);
        now.anilist = { watched: aw, progress: al.progress || 0, total: al.total || 0,
          text: al.status === "DROPPED" ? "Dropped, left alone" : (al.total ? (al.progress || 0) + " of " + al.total + " watched" : (al.progress || 0) + " watched") };
        watched.push(aw);
      }
    }
    now.watched = watched.length > 0 && watched.every(Boolean);
    out.now = now;
    return out;
  }

  function push() { env.post("trackingState", view()); }

  // From main.js

  return {
    hello: push,

    message: function (name, d) {
      d = d || {};
      if (name === "trackingHello") return push();
      if (name === "trackingConnect") return d.service === "anilist" ? connectAnilist() : connectSimkl();
      if (name === "trackingCancel") {
        if (d.service === "anilist") state.anilistWaiting = false; else cancelSimkl();
        return push();
      }
      if (name === "trackingCode") return anilistCode(d);
      if (name === "trackingDisconnect") return d.service === "anilist" ? disconnectAnilist() : disconnectSimkl();
      if (name === "trackingMark") return markWatched("button");
      if (name === "trackingUnwatch") return unwatch();
      if (name === "trackingSetAuto") {
        setPref("track.auto", d.on === true || d.on === "true" ? "true" : "false");
        if (autoOn()) startTick(); else { stopTick(); state.reported = ""; }
        return push();
      }
      if (name === "trackingSetPercent") {
        var v = parseInt(d.value, 10);
        if (!isNaN(v)) setPref("track.percent", String(Math.max(50, Math.min(100, v))));
        return push();
      }
      if (name === "trackingOpen") {
        if (d.service === "simkl" && state.simklDevice) env.open(state.simklDevice.url);
        else if (d.service === "anilist") env.open("https://anilist.co/api/v2/oauth/authorize?client_id=" + ANILIST_CLIENT_ID + "&response_type=token");
        else if (d.url && /^https:\/\/(simkl\.com|anilist\.co)\//.test(String(d.url))) env.open(String(d.url));
      }
    },

    // A sure match, the user's pick, or null when the file isn't known
    identified: function (info) {
      var key = keyOf(info);
      if (key && key === state.key && state.info) return;
      if (state.info) leaveFile();
      state.info = key ? info : null;
      state.key = key;
      state.done = false;
      state.anilist = null;
      state.anilistFor = "";
      state.note = "";
      state.paused = env.isPaused();
      if (!state.info || !anyAccount()) { if (anyAccount()) push(); return; }
      if (marks()[key] && Date.now() - marks()[key].at < MARK_AGAIN_MS) state.done = true;
      if (simkl()) refreshSimklList(false).then(push, push);
      if (anilist()) loadAnilist(info);
      startTick();
      if (!state.paused) report("start");
      push();
    },

    fileChanged: function () {
      if (state.info) leaveFile();
      state.info = null;
      state.key = "";
      state.done = false;
      state.anilist = null;
      state.anilistFor = "";
      state.pos = 0;
      state.dur = 0;
      if (anyAccount()) push();
    },

    paused: function (isPaused) {
      state.paused = !!isPaused;
      if (!state.info || !anyAccount()) return;
      if (isPaused) checkPoint(false);
      if (!state.done) report(isPaused ? "pause" : "start");
    },

    ended: function () { if (state.info) leaveFile(); },

    closing: function () { if (state.info) leaveFile(); }
  };
};
