(function () {
  var STUN = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }] };
  var sb = null, user = null, myName = "member", myId = null;
  var ch = null, ready = false, waiters = [];
  var inCall = false, starting = false, callId = null, incomingId = null, ignoredId = null;
  var localStream = null, facing = "user", micOn = true, camOn = true, chatObs = null;
  var pcs = {}, names = {}, iceQ = {}, ringTimer = null, ringCount = 0, ui = null;

  function makeUI() {
    if (ui) return ui;
    var ban = document.createElement("div");
    ban.className = "bc-banner hidden";
    ban.innerHTML = '<div class="bc-btext">Incoming call</div><div class="bc-bacts"><button type="button" class="bc-join">Join</button><button type="button" class="bc-dec">Decline</button></div>';
    document.body.appendChild(ban);
    var ov = document.createElement("div");
    ov.className = "bc-overlay hidden";
    ov.innerHTML =
      '<div class="bc-head"><div class="bc-title">Group Call</div><div class="bc-status">Connecting...</div></div>' +
      '<div class="bc-grid"><div class="bc-wait">Calling members...</div></div>' +
      '<div class="bc-local"><video autoplay playsinline muted class="mirror"></video></div>' +
      '<div class="bc-chatbox"><div class="bc-chatlog"></div><form class="bc-chatform" autocomplete="off"><input type="text" class="bc-chatinput" placeholder="Message silently..."><button type="submit" class="bc-chatsend">Send</button></form></div>' +
      '<div class="bc-controls"><button type="button" class="bc-btn bc-mic">Mic On</button><button type="button" class="bc-btn bc-cam">Cam On</button><button type="button" class="bc-btn bc-flip">Flip</button><button type="button" class="bc-btn bc-chattoggle on">Chat</button><button type="button" class="bc-btn bc-end">End</button></div>';
    document.body.appendChild(ov);
    ui = {
      ban: ban, btext: ban.querySelector(".bc-btext"), ov: ov,
      status: ov.querySelector(".bc-status"), grid: ov.querySelector(".bc-grid"),
      wait: ov.querySelector(".bc-wait"), localVid: ov.querySelector(".bc-local video"),
      chatbox: ov.querySelector(".bc-chatbox"), chatlog: ov.querySelector(".bc-chatlog"),
      chatform: ov.querySelector(".bc-chatform"), chatinput: ov.querySelector(".bc-chatinput"),
      mic: ov.querySelector(".bc-mic"), cam: ov.querySelector(".bc-cam"),
      flip: ov.querySelector(".bc-flip"), chattoggle: ov.querySelector(".bc-chattoggle"),
      end: ov.querySelector(".bc-end")
    };
    ban.querySelector(".bc-join").onclick = function () { ban.classList.add("hidden"); if (sb && user) start(sb, user, myName, incomingId); };
    ban.querySelector(".bc-dec").onclick = function () { ignoredId = incomingId; ban.classList.add("hidden"); };
    ui.mic.onclick = toggleMic; ui.cam.onclick = toggleCam; ui.flip.onclick = flipCam;
    ui.chattoggle.onclick = function () {
      var hidden = ui.chatbox.classList.toggle("hidden");
      ui.chattoggle.classList.toggle("on", !hidden);
      if (!hidden) syncChat();
    };
    ui.chatform.onsubmit = function (e) {
      e.preventDefault();
      var val = (ui.chatinput.value || "").trim();
      if (!val) return;
      var mi = document.getElementById("chat-input"), mf = document.getElementById("chat-form");
      if (!mi || !mf) { toast("Chat box nahi mila."); return; }
      if (mi.disabled) { toast("Wait, message send ho raha hai."); return; }
      mi.value = val;
      if (typeof mf.requestSubmit === "function") mf.requestSubmit();
      else mf.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
      ui.chatinput.value = "";
    };
    ui.end.onclick = function () { endCall(true); };
    return ui;
  }
  function syncChat() {
    if (!ui || !ui.chatlog) return;
    var src = document.getElementById("chat-messages");
    if (!src) return;
    ui.chatlog.innerHTML = "";
    var items = src.children, s = Math.max(0, items.length - 18);
    for (var i = s; i < items.length; i++) {
      var cl = items[i].cloneNode(true);
      if (cl.removeAttribute) cl.removeAttribute("id");
      var ids = cl.querySelectorAll ? cl.querySelectorAll("[id]") : [];
      for (var j = 0; j < ids.length; j++) ids[j].removeAttribute("id");
      ui.chatlog.appendChild(cl);
    }
    ui.chatlog.scrollTop = ui.chatlog.scrollHeight;
  }
  function startChatObs() {
    stopChatObs(); syncChat();
    var src = document.getElementById("chat-messages");
    if (src && window.MutationObserver) {
      chatObs = new MutationObserver(syncChat);
      chatObs.observe(src, { childList: true });
    }
  }
  function stopChatObs() { if (chatObs) { chatObs.disconnect(); chatObs = null; } }
  function setStatus(t) { if (ui) ui.status.textContent = t; }
  function toast(t) {
    if (typeof window.showToast === "function") { window.showToast(t); return; }
    var el = document.getElementById("toast");
    if (el) { el.textContent = t; el.classList.remove("hidden"); setTimeout(function () { el.classList.add("hidden"); }, 2600); } else setStatus(t);
  }
  function send(p) { if (ch && ready) ch.send({ type: "broadcast", event: "sig", payload: p }); }
  function stopRing() { if (ringTimer) { clearInterval(ringTimer); ringTimer = null; } }
  function flushIce(pid) {
    var pc = pcs[pid], q = iceQ[pid];
    if (!pc || !q) return;
    while (q.length) pc.addIceCandidate(new RTCIceCandidate(q.shift())).catch(function () {});
  }
  function updateWait() {
    if (!ui) return;
    var n = ui.grid.querySelectorAll(".bc-tile").length;
    ui.wait.style.display = n ? "none" : "block";
    setStatus(n ? (n + 1) + " in call" : "Waiting to join...");
  }
  function addTile(pid, stream) {
    makeUI();
    var el = ui.grid.querySelector('[data-pid="' + pid + '"]');
    if (!el) {
      el = document.createElement("div"); el.className = "bc-tile"; el.dataset.pid = pid;
      var v = document.createElement("video"); v.autoplay = true; v.playsInline = true;
      var l = document.createElement("div"); l.className = "bc-name";
      el.appendChild(v); el.appendChild(l); ui.grid.appendChild(el);
    }
    var vid = el.querySelector("video");
    if (vid.srcObject !== stream) { vid.srcObject = stream; vid.play().catch(function () {}); }
    el.querySelector(".bc-name").textContent = names[pid] || "Member";
    updateWait();
  }
  function dropPeer(pid) {
    if (pcs[pid]) { try { pcs[pid].close(); } catch (e) {} delete pcs[pid]; }
    delete iceQ[pid];
    if (ui) { var el = ui.grid.querySelector('[data-pid="' + pid + '"]'); if (el) el.remove(); }
    updateWait();
  }
  function makePC(pid) {
    if (pcs[pid]) return pcs[pid];
    var pc = new RTCPeerConnection(STUN); pcs[pid] = pc; iceQ[pid] = iceQ[pid] || [];
    if (localStream) localStream.getTracks().forEach(function (tr) { pc.addTrack(tr, localStream); });
    pc.onicecandidate = function (e) { if (e.candidate) send({ t: "ice", from: myId, to: pid, cand: e.candidate }); };
    pc.ontrack = function (e) { addTile(pid, (e.streams && e.streams[0]) ? e.streams[0] : new MediaStream([e.track])); };
    pc.onconnectionstatechange = function () {
      var s = pc.connectionState;
      if (s === "connected") { stopRing(); updateWait(); }
      else if (s === "disconnected") setStatus("Reconnecting...");
      else if (s === "failed" || s === "closed") dropPeer(pid);
    };
    return pc;
  }
  function maybeOffer(pid) {
    if (!inCall || pid === myId || pcs[pid] || myId <= pid) return;
    var pc = makePC(pid);
    pc.createOffer().then(function (o) { return pc.setLocalDescription(o).then(function () { send({ t: "offer", from: myId, to: pid, name: myName, sdp: pc.localDescription }); }); }).catch(function () {});
  }
  function onSig(msg) {
    var p = msg && msg.payload;
    if (!p || !p.from || p.from === myId) return;
    makeUI();
    if (p.t === "ring") {
      if (!inCall && p.callId !== ignoredId) { incomingId = p.callId; ui.btext.textContent = (p.name || "Member") + " calling..."; ui.ban.classList.remove("hidden"); }
    } else if (p.t === "hello" && inCall) {
      names[p.from] = p.name || "Member"; stopRing(); send({ t: "welcome", from: myId, to: p.from, name: myName }); maybeOffer(p.from);
    } else if (p.t === "welcome" && inCall && p.to === myId) {
      names[p.from] = p.name || "Member"; stopRing(); maybeOffer(p.from);
    } else if (p.t === "offer" && inCall && p.to === myId && p.sdp) {
      names[p.from] = p.name || "Member"; stopRing();
      var pc = pcs[p.from] || makePC(p.from);
      if (pc.signalingState !== "stable") return;
      pc.setRemoteDescription(new RTCSessionDescription(p.sdp)).then(function () { flushIce(p.from); return pc.createAnswer(); }).then(function (a) { return pc.setLocalDescription(a).then(function () { send({ t: "answer", from: myId, to: p.from, sdp: pc.localDescription }); }); }).catch(function () {});
    } else if (p.t === "answer" && inCall && p.to === myId && p.sdp) {
      var apc = pcs[p.from];
      if (apc && apc.signalingState === "have-local-offer") apc.setRemoteDescription(new RTCSessionDescription(p.sdp)).then(function () { flushIce(p.from); }).catch(function () {});
    } else if (p.t === "ice" && inCall && p.to === myId && p.cand) {
      var ipc = pcs[p.from];
      if (ipc && ipc.remoteDescription) ipc.addIceCandidate(new RTCIceCandidate(p.cand)).catch(function () {});
      else (iceQ[p.from] = iceQ[p.from] || []).push(p.cand);
    } else if (p.t === "bye") {
      if (p.callId && p.callId === incomingId) ui.ban.classList.add("hidden");
      if (pcs[p.from]) dropPeer(p.from);
    }
  }
  function connect(client, usr, name) {
    if (!client || !usr) return Promise.resolve(false);
    sb = client; user = usr; myName = name || "member";
    if (!myId || myId.indexOf(usr.id + "-") !== 0) myId = usr.id + "-" + Math.random().toString(36).slice(2, 7);
    makeUI();
    if (ch && ready) return Promise.resolve(true);
    if (ch) return new Promise(function (r) { waiters.push(r); });
    ch = sb.channel("bio-ncert-call-v1", { config: { broadcast: { self: false } } });
    return new Promise(function (resolve) {
      var done = false;
      function fin(ok) {
        if (done) return; done = true;
        if (!ok && ch && sb) { sb.removeChannel(ch); ch = null; ready = false; }
        resolve(ok); while (waiters.length) waiters.shift()(ok);
      }
      ch.on("broadcast", { event: "sig" }, onSig).subscribe(function (st) {
        if (st === "SUBSCRIBED") { ready = true; fin(true); }
        else if (st === "CHANNEL_ERROR" || st === "TIMED_OUT") { ready = false; fin(false); }
      });
      setTimeout(function () { fin(ready); }, 6000);
    });
  }
  function getMedia() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(new Error("no-media"));
    return navigator.mediaDevices.getUserMedia({ audio: true, video: { facingMode: "user", width: { ideal: 480 }, height: { ideal: 360 }, frameRate: { ideal: 15, max: 20 } } })
      .then(function (s) { camOn = true; return s; })
      .catch(function () { return navigator.mediaDevices.getUserMedia({ audio: true, video: false }).then(function (s) { camOn = false; return s; }); });
  }
  function start(client, usr, name, joinId) {
    if (inCall || starting) return;
    if (!client || !usr) { toast("Pehle login karo."); return; }
    if (window.BioVoice && window.BioVoice.end) window.BioVoice.end(true);
    starting = true; makeUI(); ui.ban.classList.add("hidden"); ui.ov.classList.remove("hidden");
    ui.chatbox.classList.remove("hidden"); ui.chattoggle.classList.add("on");
    startChatObs(); setStatus("Starting mic/camera...");
    connect(client, usr, name).then(function (ok) {
      if (!starting) return;
      if (!ok) { toast("Call channel connect nahi hua."); endCall(false); return; }
      return getMedia().then(function (stream) {
        if (!starting) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
        localStream = stream; inCall = true; starting = false; micOn = true; facing = "user";
        callId = joinId || (Date.now().toString(36) + Math.random().toString(36).slice(2, 5));
        ui.localVid.srcObject = stream; ui.localVid.className = "mirror";
        ui.mic.textContent = "Mic On"; ui.mic.classList.remove("off");
        ui.cam.textContent = camOn ? "Cam On" : "No Cam"; ui.cam.classList.toggle("off", !camOn);
        ui.wait.textContent = joinId ? "Connecting..." : "Ringing members..."; ui.wait.style.display = "block";
        setStatus(joinId ? "Joining..." : "Ringing...");
        send({ t: "hello", from: myId, name: myName });
        if (!joinId) {
          ringCount = 0; send({ t: "ring", from: myId, name: myName, callId: callId });
          ringTimer = setInterval(function () {
            if (!inCall || Object.keys(pcs).length || ++ringCount > 12) { stopRing(); return; }
            send({ t: "ring", from: myId, name: myName, callId: callId });
          }, 3500);
        }
      }).catch(function () { toast("Camera/Mic permission Allow karo."); endCall(false); });
    });
  }
  function toggleMic() {
    if (!localStream) return; micOn = !micOn;
    localStream.getAudioTracks().forEach(function (t) { t.enabled = micOn; });
    ui.mic.textContent = micOn ? "Mic On" : "Muted"; ui.mic.classList.toggle("off", !micOn);
  }
  function toggleCam() {
    if (!localStream) return; var vt = localStream.getVideoTracks();
    if (!vt.length) { toast("Camera nahi mila."); return; }
    camOn = !camOn; vt.forEach(function (t) { t.enabled = camOn; });
    ui.cam.textContent = camOn ? "Cam On" : "Cam Off"; ui.cam.classList.toggle("off", !camOn);
  }
  function flipCam() {
    if (!localStream || !localStream.getVideoTracks().length) return;
    var next = facing === "user" ? "environment" : "user";
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: next }, width: { ideal: 480 }, height: { ideal: 360 }, frameRate: { ideal: 15, max: 20 } }, audio: false }).then(function (ns) {
      var nt = ns.getVideoTracks()[0]; if (!nt) return; nt.enabled = camOn;
      var old = localStream.getVideoTracks()[0];
      Object.keys(pcs).forEach(function (k) { var s = pcs[k].getSenders().find(function (x) { return x.track && x.track.kind === "video"; }); if (s) s.replaceTrack(nt).catch(function () {}); });
      if (old) { localStream.removeTrack(old); old.stop(); }
      localStream.addTrack(nt); facing = next; ui.localVid.srcObject = localStream; ui.localVid.className = facing === "user" ? "mirror" : "";
    }).catch(function () { toast("Camera flip fail."); });
  }
  function endCall(notify) {
    stopRing(); stopChatObs(); starting = false;
    if (notify && callId) send({ t: "bye", from: myId, callId: callId });
    inCall = false; callId = null; Object.keys(pcs).forEach(dropPeer);
    if (localStream) { localStream.getTracks().forEach(function (t) { t.stop(); }); localStream = null; }
    if (ui) { ui.localVid.srcObject = null; ui.ov.classList.add("hidden"); }
  }
  function disconnect() {
    endCall(true); incomingId = null; ignoredId = null; if (ui) ui.ban.classList.add("hidden");
    if (ch && sb) { try { sb.removeChannel(ch); } catch (e) {} }
    ch = null; ready = false; waiters = []; myId = null;
  }
  window.addEventListener("pagehide", function () { if (inCall) endCall(true); });
  window.BioCall = { connect: connect, start: start, end: endCall, disconnect: disconnect };
})();
