// Public campaign labels only. Never forward a raw query, account or device identifier.
(function () {
  "use strict";
  const sources = [
    "appcircle", "macrumors", "donanimhaber", "vibecrew", "producthunt",
    "disquiet", "devcircle", "untag", "kodeco", "androiddevelopers",
    "androidhilfe", "androidcentral", "getindieapps", "truelaunch",
    "indieapps", "ideavalu", "iptvapps", "ruliweb", "geeknews", "indiehackers",
    "frandroid", "androidforumseu",
    "produk", "devmode", "appduo", "techmag", "awesomeiptv", "alternativeto",
    "pltvdirectfr", "plkulturechronikfr", "plandroidponselcom",
    "plxatakahomecom", "pljustgeekfr", "plvomcomua"
  ];
  const aliases = new Map([
    ["indie-apps.com", "indieapps"], ["getindieapps.com", "getindieapps"],
    ["truelaunch.app", "truelaunch"], ["donanim", "donanimhaber"]
  ]);

  function links(source) {
    if (!sources.includes(source)) return null;
    const campaign = "atv1_" + source;
    const tags = new URLSearchParams({utm_source: source, utm_campaign: campaign});
    const play = new URL("https://play.google.com/store/apps/details?id=com.aura.tv");
    tags.forEach((value, key) => play.searchParams.set(key, value));
    play.searchParams.set("referrer", tags.toString());
    return {
      source, campaign,
      site: "https://auratv.mesikalabs.com/?" + tags,
      apple: "https://apps.apple.com/app/apple-store/id6762010608?pt=128617862&ct=" + campaign + "&mt=8",
      play: play.href,
      appleShort: "https://auratv.mesikalabs.com/get/?apple=" + source,
      playShort: "https://auratv.mesikalabs.com/get/?play=" + source,
    };
  }
  if (typeof document === "undefined") {
    if (typeof module !== "undefined") module.exports = {sources, links};
    return;
  }

  const params = new URLSearchParams(location.search);
  if (location.pathname === "/get/") {
    const entries = Array.from(params);
    if (entries.length !== 1) return;
    const [store, source] = entries[0];
    const target = links(source);
    if (target && (store === "apple" || store === "play")) location.replace(target[store]);
    return;
  }

  const candidates = params.getAll("utm_source").concat(params.getAll("ref"));
  if (candidates.length !== 1) return;
  const source = aliases.get(candidates[0]) || candidates[0];
  const target = links(source);
  if (!target) return;
  for (const link of document.links) {
    if (link.href === "https://apps.apple.com/app/id6762010608") link.href = target.apple;
    else if (link.href === "https://play.google.com/store/apps/details?id=com.aura.tv") link.href = target.play;
    else if (link.origin === location.origin && !link.hash && !link.search &&
             link.pathname !== location.pathname &&
             ["/", "/he/", "/google-tv/", "/he/google-tv/"].includes(link.pathname)) {
      const next = new URL(link.href);
      next.searchParams.set("utm_source", source);
      link.href = next.href;
    }
  }
})();
