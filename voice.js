(function () {
  var ALLOWED = ["somnath@bio.com", "shradha@bio.com"];
  var STUN = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }] };
  var sb = null, user = null, myEmail = "", myName = "member", myId = null;
  var ch = null, ready = false, waiters = [];
  var inCall = false, starting = false, toggling = false, callId = null;
  var incoming = null, ignoredId = null;
  var localStream = null, micOn = false, partnerMic = null, partnerName = "";
  var pcs = {}, iceQ = {}, ringTimer = null, ringCount = 0;
  var btn = null, ui = null, audioEl = null;

  function isAllowed(usr) { return !!(usr && usr.email && ALLOWED.indexOf(usr.email.trim().toLowerCase()) !== -1); }
  function injectCSS() {
    if (document.getElementById("bv-style")) return;
    var st = document.createElement("style"); st.id = "bv-style";
    st.textContent =
      ".bv-hidden{display:none!important}" +
      ".bv-topbtn{font-size:17px;line-height:1}" +
      ".bv-topbtn.live{border-color:#22c55e!important;box-shadow:0 0 9px rgba(34,197,94,.45)}" +
      ".bv-pop{position:fixed;top:12px;left:12px;right:12px;z-index:9997;max-width:420px;margin:0 auto;background:#16161a;border:1.5px solid #d4af37;border-radius:15px;padding:12px 14px;box-shadow:0 10px 28px rgba(0,0,0,.72);color:#f5e6b3}" +
      ".bv-pop-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}" +
      ".bv-pop-title{font-size:14px;font-weight:700;color:#f3d77c}" +
      ".bv-pop-sub{font-size:12px;color:#c9b882;margin-top:2px}" +
      ".bv-x{background:transparent;border:none;color:#c9b882;font-size:20px;line-height:1;padding:2px 6px;cursor:pointer}" +
      ".bv-pop-acts{display:flex;gap:8px}" +
      ".bv-on,.bv-listen{flex:1;border:none;border-radius:10px;padding:9px 10px;font-size:13px;font-weight:700;cursor:pointer}" +
      ".bv-on{background:#22c55e;color:#052110}" +
      ".bv-listen{background:#232329;color:#f3d77c;border:1px solid #d4af37}" +
      ".bv-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 12px;background:#141418;border-bottom:1px solid rgba(212,175,55,.28);color:#f5e6b3;flex-shrink:0}" +
      ".bv-info{display:flex;align-items:center;gap:7px;min-width:0;font-size:12px;color:#c9b882}" +
      ".bv-dot{width:8px;height:8px;border-radius:50%;background:#6b7280;flex-shrink:0}" +
      ".bv-dot.on{background:#22c55e;box-shadow:0 0 7px rgba(34,197,94,.7)}" +
      ".bv-dot.listen{background:#d4af37}" +
      ".bv-txt{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
      ".bv-bacts{display:flex;align-items:center;gap:6px;flex-shrink:0}" +
      ".bv-toggle{border:none;border-radius:9px;padding:5px 11px;font-size:12px;font-weight:700;cursor:pointer;background:#22c55e;color:#052110}" +
      ".bv-toggle.off{background:#3a2415;color:#fbbf24;border:1px solid #fbbf24}";
    document.head.appendChild(st);
  }
  function toast(t) {
    if (typeof window.showToast === "function") { window.showToast(t); return; }
    var el = document.getElementById("toast");
    if (el) { el.textContent = t; el.classList.remove("hidden"); setTimeout(function () { el.classList.add("hidden"); }, 2600); }
  }
  function unlockAudio() {
    makeUI();
    if (audioEl) { audioEl.muted = false; audioEl.play().catch(function () {}); }
  }
  function ensureButton() {
    injectCSS();
    var actions = document.querySelector("#chat-screen .chat-actions");
    if (!actions) return null;
    if (btn && btn.isConnected) { btn.classList.remove("bv-hidden"); return btn; }
    btn = document.createElement("button");
    btn.id = "voice-party-btn"; btn.type = "button"; btn.className = "icon-btn bv-topbtn";
    btn.title = "Party Voice"; btn.setAttribute("aria-label", "Party Voice");
    btn.textContent = "\uD83C\uDFA4";
    btn.onclick = function () {
      unlockAudio();
      if (inCall || starting) { toast("Upar bar se Mic ON / OFF karo."); return; }
      if (incoming && ui) { ui.pop.classList.remove("bv-hidden"); return; }
      start(sb, user, myName, null, true);
    };
    actions.insertBefore(btn, actions.firstChild);
    return btn;
  }
  function makeUI() {
    injectCSS();
    if (!audioEl) {
      audioEl = document.createElement("audio");
      audioEl.autoplay = true; audioEl.playsInline = true; audioEl.className = "bv-hidden";
      document.body.appendChild(audioEl);
    }
    if (ui) {
      if (!ui.bar.isConnected) {
        var m = document.getElementById("chat-messages");
        if (m && m.parentNode) m.parentNode.insertBefore(ui.bar, m);
      }
      return ui;
    }
    var pop = document.createElement("div"); pop.className = "bv-pop bv-hidden";
    pop.innerHTML =
      '<div class="bv-pop-head"><div><div class="bv-pop-title">Party Voice</div><div class="bv-pop-sub">Mic ON ya Listen-Only join karo</div></div><button type="button" class="bv-x" aria-label="Close">\u00D7</button></div>' +
      '<div class="bv-pop-acts"><button type="button" class="bv-on">Mic ON</button><button type="button" class="bv-listen">Listen (Mic OFF)</button></div>';
    document.body.appendChild(pop);

    var bar = document.createElement("div"); bar.id = "bv-bar"; bar.className = "bv-bar bv-hidden";
    bar.innerHTML =
      '<div class="bv-info"><span class="bv-dot"></span><span class="bv-txt">Party Voice</span></div>' +
      '<div class="bv-bacts"><button type="button" class="bv-toggle off">Mic: OFF</button><button type="button" class="bv-x" aria-label="Close">\u00D7</button></div>';
    var msgs = document.getElementById("chat-messages");
    if (msgs && msgs.parentNode) msgs.parentNode.insertBefore(bar, msgs);
    else document.body.appendChild(bar);

    ui = {
      pop: pop, popTitle: pop.querySelector(".bv-pop-title"), popSub: pop.querySelector(".bv-pop-sub"),
      bar: bar, dot: bar.querySelector(".bv-dot"), txt: bar.querySelector(".bv-txt"),
      toggle: bar.querySelector(".bv-toggle")
    };
    pop.querySelector(".bv-on").onclick = function () {
      if (!incoming) return; var cid = incoming.callId; incoming = null;
      pop.classList.add("bv-hidden"); unlockAudio(); start(sb, user, myName, cid, true);
    };
    pop.querySelector(".bv-listen").onclick = function () {
      if (!incoming) return; var cid = incoming.callId; incoming = null;
      pop.classList.add("bv-hidden"); unlockAudio(); start(sb, user, myName, cid, false);
    };
    pop.querySelector(".bv-x").onclick = function () {
      if (incoming) ignoredId = incoming.callId;
      incoming = null; pop.classList.add("bv-hidden");
    };
    ui.toggle.onclick = toggleMic;
    bar.querySelector(".bv-x").onclick = function () { endCall(true); };
    return ui;
  }
  function send(p) { if (ch && ready) ch.send({ type: "broadcast", event: "voice", payload: p }); }
  function stopRing() { if (ringTimer) { clearInterval(ringTimer); ringTimer = null; } }
  function setStatus(t, cls) {
    if (!ui) return;
    ui.txt.textContent = t; ui.dot.classList.remove("on", "listen");
    if (cls) ui.dot.classList.add(cls);
  }
  function renderBar() {
    if (!ui) return;
    ui.toggle.textContent = micOn ? "Mic: ON" : "Mic: OFF";
    ui.toggle.classList.toggle("off", !micOn);
    if (btn) btn.classList.toggle("live", inCall);
    var connected = Object.keys(pcs).length > 0;
    if (!connected) {
      if (starting) setStatus("Connecting...", "listen");
      else setStatus(ringTimer ? "Ringing..." : "Waiting...", "listen");
      return;
    }
    var nm = partnerName || "Partner";
    if (partnerMic === true) setStatus(nm + ": Mic ON", "on");
    else if (partnerMic === false) setStatus(nm + ": Listen Only", "listen");
    else setStatus(nm + ": Connected", "on");
  }
  function getAudioSender(pc) {
    var txs = pc.getTransceivers ? pc.getTransceivers() : [];
    for (var i = 0; i < txs.length; i++) {
      if (txs[i].receiver && txs[i].receiver.track && txs[i].receiver.track.kind === "audio") return txs[i].sender;
    }
    var s = pc.getSenders ? pc.getSenders() : [];
    for (var j = 0; j < s.length; j++) if (s[j].track && s[j].track.kind === "audio") return s[j];
    return null;
  }
  function attachLocalAudio(pc) {
    var txs = pc.getTransceivers ? pc.getTransceivers() : [], tx = null;
    for (var i = 0; i < txs.length; i++) {
      if (txs[i].receiver && txs[i].receiver.track && txs[i].receiver.track.kind === "audio") { tx = txs[i]; break; }
    }
    if (!tx && pc.addTransceiver) tx = pc.addTransceiver("audio", { direction: "sendrecv" });
    if (tx) {
      try { tx.direction = "sendrecv"; } catch (e) {}
      var tr = (localStream && localStream.getAudioTracks()[0]) || null;
      tx.sender.replaceTrack(tr).catch(function () {});
    }
  }
  function flushIce(pid) {
    var pc = pcs[pid], q = iceQ[pid];
    if (!pc || !q) return;
    while (q.length) pc.addIceCandidate(new RTCIceCandidate(q.shift())).catch(function () {});
  }
  function dropPeer(pid) {
    if (pcs[pid]) { try { pcs[pid].close(); } catch (e) {} delete pcs[pid]; }
    delete iceQ[pid];
    if (audioEl) audioEl.srcObject = null;
    partnerMic = null; partnerName = "";
    if (inCall) renderBar();
  }
  function makePC(pid, isOfferer) {
    if (pcs[pid]) return pcs[pid];
    var pc = new RTCPeerConnection(STUN); pcs[pid] = pc; iceQ[pid] = iceQ[pid] || [];
    if (isOfferer) attachLocalAudio(pc);
    pc.onicecandidate = function (e) { if (e.candidate) send({ t: "ice", from: myId, to: pid, email: myEmail, cand: e.candidate }); };
    pc.ontrack = function (e) {
      var stream = (e.streams && e.streams[0]) ? e.streams[0] : new MediaStream([e.track]);
      if (audioEl && audioEl.srcObject !== stream) { audioEl.srcObject = stream; audioEl.play().catch(function () {}); }
      renderBar();
    };
    pc.onconnectionstatechange = function () {
      var s = pc.connectionState;
      if (s === "connected") { stopRing(); send({ t: "mic", from: myId, to: pid, email: myEmail, name: myName, on: micOn }); renderBar(); }
      else if (s === "disconnected") setStatus("Reconnecting...", "listen");
      else if (s === "failed" || s === "closed") dropPeer(pid);
    };
    return pc;
  }
  function maybeOffer(pid) {
    if (!inCall || pid === myId || pcs[pid] || myId <= pid) return;
    var pc = makePC(pid, true);
    pc.createOffer().then(function (o) { return pc.setLocalDescription(o); })
      .then(function () { send({ t: "offer", from: myId, to: pid, email: myEmail, name: myName, sdp: pc.localDescription }); })
      .catch(function () {});
  }
  function onSig(msg) {
    var p = msg && msg.payload;
    if (!p || !p.from || p.from === myId) return;
    if (!p.email || ALLOWED.indexOf(p.email.toLowerCase()) === -1) return;
    makeUI();
    if (p.t === "ring") {
      if (inCall) {
        partnerName = p.name || partnerName || "Partner"; stopRing();
        send({ t: "welcome", from: myId, to: p.from, email: myEmail, name: myName, on: micOn });
        maybeOffer(p.from);
      } else if (!starting && p.callId !== ignoredId) {
        incoming = { callId: p.callId, from: p.from, name: p.name || "Partner" };
        ui.popTitle.textContent = (p.name || "Partner") + " \u2022 Party Voice";
        ui.popSub.textContent = "Mic ON ya Listen-Only join karo";
        ui.pop.classList.remove("bv-hidden");
      }
    } else if (p.t === "hello" && inCall) {
      partnerName = p.name || "Partner"; if (typeof p.on === "boolean") partnerMic = p.on;
      stopRing(); send({ t: "welcome", from: myId, to: p.from, email: myEmail, name: myName, on: micOn });
      renderBar(); maybeOffer(p.from);
    } else if (p.t === "welcome" && inCall && p.to === myId) {
      partnerName = p.name || "Partner"; if (typeof p.on === "boolean") partnerMic = p.on;
      stopRing(); renderBar(); maybeOffer(p.from);
    } else if (p.t === "offer" && inCall && p.to === myId && p.sdp) {
      partnerName = p.name || "Partner"; stopRing();
      var pc = pcs[p.from] || makePC(p.from, false);
      if (pc.signalingState !== "stable") return;
      pc.setRemoteDescription(new RTCSessionDescription(p.sdp))
        .then(function () { attachLocalAudio(pc); flushIce(p.from); return pc.createAnswer(); })
        .then(function (a) { return pc.setLocalDescription(a); })
        .then(function () { send({ t: "answer", from: myId, to: p.from, email: myEmail, sdp: pc.localDescription }); })
        .catch(function () {});
    } else if (p.t === "answer" && inCall && p.to === myId && p.sdp) {
      var apc = pcs[p.from];
      if (apc && apc.signalingState === "have-local-offer") {
        apc.setRemoteDescription(new RTCSessionDescription(p.sdp)).then(function () { flushIce(p.from); }).catch(function () {});
      }
    } else if (p.t === "ice" && inCall && p.to === myId && p.cand) {
      var ipc = pcs[p.from];
      if (ipc && ipc.remoteDescription) ipc.addIceCandidate(new RTCIceCandidate(p.cand)).catch(function () {});
      else (iceQ[p.from] = iceQ[p.from] || []).push(p.cand);
    } else if (p.t === "mic" && inCall && p.to === myId) {
      partnerName = p.name || partnerName || "Partner"; partnerMic = !!p.on; renderBar();
    } else if (p.t === "bye") {
      if (incoming && p.callId && p.callId === incoming.callId) { incoming = null; ui.pop.classList.add("bv-hidden"); }
      if (pcs[p.from]) { dropPeer(p.from); setStatus("Partner left", ""); }
    }
  }
  function connect(client, usr, name) {
    if (!client || !isAllowed(usr)) { if (btn) btn.classList.add("bv-hidden"); return Promise.resolve(false); }
    sb = client; user = usr; myEmail = usr.email.trim().toLowerCase(); myName = name || "member";
    if (!myId || myId.indexOf(usr.id + "-") !== 0) myId = usr.id + "-" + Math.random().toString(36).slice(2, 7);
    ensureButton(); makeUI();
    if (ch && ready) return Promise.resolve(true);
    if (ch) return new Promise(function (r) { waiters.push(r); });
    ch = sb.channel("bio-ncert-voice-v1", { config: { broadcast: { self: false } } });
    return new Promise(function (resolve) {
      var done = false;
      function fin(ok) {
        if (done) return; done = true;
        if (!ok && ch && sb) { sb.removeChannel(ch); ch = null; ready = false; }
        resolve(ok); while (waiters.length) waiters.shift()(ok);
      }
      ch.on("broadcast", { event: "voice" }, onSig).subscribe(function (st) {
        if (st === "SUBSCRIBED") { ready = true; fin(true); }
        else if (st === "CHANNEL_ERROR" || st === "TIMED_OUT") { ready = false; fin(false); }
      });
      setTimeout(function () { fin(ready); }, 6000);
    });
  }
  function reqMic() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(new Error("no-mic"));
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false });
  }
  function enterCall(stream, joinId) {
    if (!starting) { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); return; }
    localStream = stream || null; micOn = !!localStream; inCall = true; starting = false;
    partnerMic = null; partnerName = "";
    callId = joinId || (Date.now().toString(36) + Math.random().toString(36).slice(2, 5));
    renderBar();
    send({ t: "hello", from: myId, email: myEmail, name: myName, on: micOn });
    if (!joinId) {
      ringCount = 0; send({ t: "ring", from: myId, email: myEmail, name: myName, callId: callId });
      ringTimer = setInterval(function () {
        if (!inCall || Object.keys(pcs).length || ++ringCount > 12) { stopRing(); if (inCall) renderBar(); return; }
        send({ t: "ring", from: myId, email: myEmail, name: myName, callId: callId });
      }, 3200);
      renderBar();
    }
  }
  function start(client, usr, name, joinId, wantMic) {
    if (inCall || starting) return;
    if (!isAllowed(usr)) { toast("Sirf 2 approved IDs ke liye hai."); return; }
    starting = true; makeUI(); ui.pop.classList.add("bv-hidden"); ui.bar.classList.remove("bv-hidden");
    setStatus("Connecting...", "listen");
    connect(client, usr, name).then(function (ok) {
      if (!starting) return;
      if (!ok) { toast("Voice channel connect nahi hua."); endCall(false); return; }
      if (!wantMic) { enterCall(null, joinId); return; }
      reqMic().then(function (s) { enterCall(s, joinId); }).catch(function () {
        toast("Mic OFF hai — Listen-Only join ho gaya.");
        enterCall(null, joinId);
      });
    });
  }
  function enableMic() {
    if (!inCall || toggling) return;
    toggling = true;
    reqMic().then(function (s) {
      if (!inCall) { s.getTracks().forEach(function (t) { t.stop(); }); toggling = false; return; }
      var tr = s.getAudioTracks()[0];
      if (!tr) { s.getTracks().forEach(function (t) { t.stop(); }); toggling = false; return; }
      localStream = s; micOn = true; toggling = false;
      Object.keys(pcs).forEach(function (pid) {
        var sender = getAudioSender(pcs[pid]);
        if (sender) sender.replaceTrack(tr).catch(function () {});
        send({ t: "mic", from: myId, to: pid, email: myEmail, name: myName, on: true });
      });
      renderBar();
    }).catch(function () { toggling = false; toast("Mic permission Allow karo."); });
  }
  function disableMic() {
    if (!inCall) return;
    micOn = false;
    Object.keys(pcs).forEach(function (pid) {
      var sender = getAudioSender(pcs[pid]);
      if (sender) sender.replaceTrack(null).catch(function () {});
      send({ t: "mic", from: myId, to: pid, email: myEmail, name: myName, on: false });
    });
    if (localStream) { localStream.getTracks().forEach(function (t) { t.stop(); }); localStream = null; }
    renderBar();
  }
  function toggleMic() { if (!inCall) return; if (micOn) disableMic(); else enableMic(); }
  function endCall(notify) {
    stopRing(); starting = false; toggling = false;
    if (notify && callId) send({ t: "bye", from: myId, email: myEmail, callId: callId });
    inCall = false; callId = null; micOn = false; partnerMic = null; partnerName = "";
    Object.keys(pcs).forEach(dropPeer);
    if (localStream) { localStream.getTracks().forEach(function (t) { t.stop(); }); localStream = null; }
    if (audioEl) audioEl.srcObject = null;
    if (ui) ui.bar.classList.add("bv-hidden");
    if (btn) btn.classList.remove("live");
  }
  function disconnect() {
    endCall(true); incoming = null; ignoredId = null;
    if (ui) ui.pop.classList.add("bv-hidden");
    if (btn) btn.classList.add("bv-hidden");
    if (ch && sb) { try { sb.removeChannel(ch); } catch (e) {} }
    ch = null; ready = false; waiters = []; myId = null;
  }
  window.addEventListener("pagehide", function () { if (inCall) endCall(true); });
  window.BioVoice = { connect: connect, start: start, end: endCall, disconnect: disconnect };
})();
