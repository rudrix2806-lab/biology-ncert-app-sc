(function () {
  var ch = null, sb = null, myUid = null, myName = "member", myKey = null, ready = false, bar = null, dot = null, txt = null;

  function ensureBar() {
    if (bar && bar.isConnected) return bar;
    if (!document.getElementById("bp-style")) {
      var st = document.createElement("style");
      st.id = "bp-style";
      st.textContent = ".bp-bar{display:flex;align-items:center;gap:8px;padding:6px 14px;background:#121216;border-bottom:1px solid rgba(212,175,55,.22);font-size:12px;color:#c9b882;flex-shrink:0}.bp-dot{width:8px;height:8px;border-radius:50%;background:#6b7280;flex-shrink:0}.bp-dot.on{background:#22c55e;box-shadow:0 0 8px rgba(34,197,94,.7)}.bp-dot.err{background:#f59e0b}.bp-txt{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}";
      document.head.appendChild(st);
    }
    bar = document.createElement("div"); bar.id = "bp-bar"; bar.className = "bp-bar";
    dot = document.createElement("span"); dot.className = "bp-dot";
    txt = document.createElement("span"); txt.className = "bp-txt";
    txt.textContent = "Checking online members...";
    bar.appendChild(dot); bar.appendChild(txt);
    var head = document.querySelector("#chat-screen .chat-header");
    if (head && head.parentNode) head.parentNode.insertBefore(bar, head.nextSibling);
    return bar;
  }

  function render() {
    if (!ch || !bar) return;
    var state = ch.presenceState ? ch.presenceState() : {};
    var others = {}, myTabs = 0;
    Object.keys(state || {}).forEach(function (k) {
      (state[k] || []).forEach(function (m) {
        if (!m || !m.uid) return;
        if (m.uid === myUid) { myTabs++; return; }
        others[m.uid] = m.name || "Member";
      });
    });
    var names = Object.keys(others).map(function (id) { return others[id]; });
    dot.classList.remove("on", "err");
    if (names.length) {
      dot.classList.add("on");
      txt.textContent = "Online (" + names.length + "): " + names.join(", ");
    } else {
      txt.textContent = myTabs > 1 ? "Only you online (" + myTabs + " devices)" : "Only you online";
    }
  }

  function trackNow() {
    if (ch && ready && myUid) {
      var p = ch.track({ uid: myUid, name: myName, at: Date.now() });
      if (p && p.catch) p.catch(function () {});
    }
  }

  function onVis() { if (document.visibilityState === "visible") trackNow(); }
  function onHide() { if (ch && ready) { try { ch.untrack(); } catch (e) {} } }

  function connect(client, usr, name) {
    if (!client || !usr) return;
    if (ch && myUid === usr.id) { trackNow(); render(); return; }
    disconnect();
    sb = client; myUid = usr.id; myName = name || "member";
    myKey = myUid + "-" + Math.random().toString(36).slice(2, 7);
    var ul = document.getElementById("chat-user-label");
    if (ul) ul.textContent = "You: " + myName;
    ensureBar();
    dot.classList.remove("on", "err");
    txt.textContent = "Checking online members...";
    ch = sb.channel("bio-ncert-presence-v1", { config: { presence: { key: myKey } } });
    ch.on("presence", { event: "sync" }, render);
    ch.subscribe(function (st) {
      if (st === "SUBSCRIBED") { ready = true; trackNow(); render(); }
      else if (st === "CHANNEL_ERROR" || st === "TIMED_OUT") {
        ready = false; dot.classList.add("err"); txt.textContent = "Online status unavailable";
      }
    });
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", onHide);
  }

  function disconnect() {
    document.removeEventListener("visibilitychange", onVis);
    window.removeEventListener("pagehide", onHide);
    if (ch && sb) {
      try { ch.untrack(); } catch (e) {}
      try { sb.removeChannel(ch); } catch (e) {}
    }
    ch = null; ready = false; myUid = null; myKey = null;
    if (dot && txt) { dot.classList.remove("on", "err"); txt.textContent = "Offline"; }
  }

  window.BioPresence = { connect: connect, disconnect: disconnect };
})();
