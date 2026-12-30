"use strict";
(() => {
  const $=id=>document.getElementById(id);
  const screens=["lobby","waiting","game","results"];
  const show=id=>screens.forEach(s=>$(s).hidden=s!==id);
  const globe=WorldMap.globe($("map"));
  let places=[],byId=new Map(),peer=null,upstream=null,connections=new Map();
  let role="solo",players=[],myId="host",room="",config={},phase="idle",round=0;
  let target=null,deadline=0,duration=0,timer=0,advance=0,locked=false,sound=false,ctxAudio=null;
  const name=()=>($("nickname").value.trim().slice(0,20)||"Player");
  const status=s=>$("status").textContent=s;
  function beep(ok){
    if(!sound)return;
    try{
      ctxAudio=ctxAudio||new AudioContext();
      const o=ctxAudio.createOscillator(),g=ctxAudio.createGain(),t=ctxAudio.currentTime;
      o.frequency.value=ok?660:220;g.gain.setValueAtTime(.06,t);g.gain.exponentialRampToValueAtTime(.001,t+.12);
      o.connect(g);g.connect(ctxAudio.destination);o.start(t);o.stop(t+.13);
    }catch(e){}
  }
  $("sound").onclick=()=>{sound=!sound;$("sound").textContent=sound?"Sound on":"Sound off";$("sound").setAttribute("aria-pressed",String(sound));};
  function settings(){return {rounds:Number($("rounds").value),seconds:Number($("seconds").value),territories:$("territories").checked};}
  function list(id,items){
    const el=$(id);el.replaceChildren();
    for(const item of items){const li=document.createElement("li");li.textContent=item;el.append(li);}
  }
  function ranked(){return players.slice().sort((a,b)=>b.score-a.score||b.streak-a.streak);}
  function scores(){list("leaders",ranked().map(p=>p.name+" · "+p.score.toLocaleString()+" pts"+(p.solved?" ✓":"")));const me=players.find(p=>p.id===myId);$("score").textContent=me?.score.toLocaleString()||"0";$("streak").textContent=me?.streak||0;}
  function send(c,msg){if(c?.open)c.send(msg);}
  function broadcast(msg){for(const c of connections.values())send(c,msg);}
  function lobbyUpdate(){
    list("members",players.map(p=>p.name+(p.id==="host"?" (host)":"")));
    $("start").hidden=role!=="host";
  }
  function publishLobby(){lobbyUpdate();broadcast({type:"lobby",players});}
  function cleanup(){
    clearInterval(timer);clearTimeout(advance);phase="idle";
    const old=peer;peer=null;upstream=null;connections.clear();if(old)old.destroy();
    role="solo";myId="host";room="";players=[];locked=false;
  }
  function home(){cleanup();show("lobby");status("Map ready · "+places.length+" places.");}
  function failRoom(message){home();status(message);}
  function peerLibrary(){
    if(window.Peer)return Promise.resolve();
    return new Promise((resolve,reject)=>{
      const urls=["./assets/peerjs.min.js","https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js","https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js"];
      function next(){
        if(!urls.length){reject(new Error("Multiplayer library unavailable."));return;}
        const s=document.createElement("script");s.src=urls.shift();
        s.onload=()=>window.Peer?resolve():next();s.onerror=()=>{s.remove();next();};document.head.append(s);
      }next();
    });
  }
  const prefix="mapsprint-v1-";
  function roomCode(){const a=new Uint8Array(5);crypto.getRandomValues(a);return Array.from(a,x=>(x%36).toString(36)).join("").toUpperCase();}
  function waiting(){show("waiting");$("roomCode").textContent=room; lobbyUpdate();}
  function attachHost(c){
    c.on("open",()=>{send(c,{type:"welcome",id:c.peer});});
    c.on("data",m=>{
      if(!m||typeof m!=="object")return;
      if(m.type==="hello" && phase==="idle"){
        if(!players.some(p=>p.id===c.peer)){
          if(players.length>=12){send(c,{type:"error",message:"Room is full."});c.close();return;}
          players.push({id:c.peer,name:String(m.name||"Player").trim().slice(0,20),score:0,streak:0,solved:false});
        }publishLobby();
      }else if(m.type==="answer" && phase==="playing" && m.round===round)judge(c.peer,String(m.answer||"").slice(0,80));
    });
    c.on("close",()=>{
      connections.delete(c.peer);players=players.filter(p=>p.id!==c.peer);
      if(phase==="idle")publishLobby();
      else if(phase==="playing"){broadcast({type:"players",players});scores();maybeAdvance();}
    });
    c.on("error",()=>c.close());
  }
  async function hostRoom(){
    status("Opening room…");$("host").disabled=true;
    try{
      await peerLibrary();cleanup();role="host";room=roomCode();
      players=[{id:"host",name:name(),score:0,streak:0,solved:false}];
      peer=new Peer(prefix+room.toLowerCase());
      peer.on("open",()=>{waiting();$("roomStatus").textContent="Room is open. Up to 12 players.";});
      peer.on("connection",c=>{if(phase!=="idle"){c.close();return;}connections.set(c.peer,c);attachHost(c);});
      peer.on("error",e=>failRoom("Room connection failed: "+(e.type||"network error")));
    }catch(e){failRoom(e.message);}finally{$("host").disabled=false;}
  }
  async function joinRoom(){
    const code=$("code").value.trim().toLowerCase();
    if(!/^[a-z0-9]{5}$/.test(code)){status("Enter the five-character room code.");return;}
    status("Joining room…");$("join").disabled=true;
    try{
      await peerLibrary();cleanup();role="client";room=code.toUpperCase();
      peer=new Peer();
      peer.on("open",()=>{
        upstream=peer.connect(prefix+code,{reliable:true});
        const timeout=setTimeout(()=>{if(!upstream?.open)failRoom("Room could not be reached.");},12000);
        upstream.on("open",()=>{clearTimeout(timeout);send(upstream,{type:"hello",name:name()});waiting();$("roomStatus").textContent="Connected. Waiting for host.";});
        upstream.on("data",receive);
        upstream.on("close",()=>{clearTimeout(timeout);if(role==="client")failRoom("The host disconnected.");});
        upstream.on("error",()=>failRoom("Room connection failed."));
      });
      peer.on("error",e=>failRoom("Could not join: "+(e.type||"network error")));
    }catch(e){failRoom(e.message);}finally{$("join").disabled=false;}
  }
  function receive(m){
    if(!m||typeof m!=="object")return;
    if(m.type==="welcome")myId=m.id;
    if(m.type==="lobby"){players=m.players;lobbyUpdate();}
    if(m.type==="round"){players=m.players;round=m.round;config=m.config;beginDisplay(m.target,m.seconds);}
    if(m.type==="players"){players=m.players;scores();}
    if(m.type==="reveal"){players=m.players;revealDisplay(m.name);}
    if(m.type==="end"){players=m.players;finishDisplay();}
    if(m.type==="error")failRoom(m.message);
  }
  function start(){
    config=settings();round=0;phase="playing";
    players.forEach(p=>{p.score=0;p.streak=0;p.solved=false;});
    nextRound();
  }
  function nextRound(){
    if(round>=config.rounds){phase="end";broadcast({type:"end",players});finishDisplay();return;}
    round++;
    const pool=places.filter(p=>config.territories||!p.territory);
    let available=pool.filter(p=>p.id!==target?.id);if(!available.length)available=pool;
    target=available[Math.floor(Math.random()*available.length)];
    players.forEach(p=>p.solved=false);
    broadcast({type:"round",round,target:target.id,seconds:config.seconds,config,players});
    beginDisplay(target.id,config.seconds);
    deadline=performance.now()+config.seconds*1000;
  }
  function beginDisplay(id,seconds){
    clearInterval(timer);clearTimeout(advance);
    target=byId.get(id);
    if(!target){failRoom("Map versions differ. Reload the page.");return;}
    phase="playing";locked=false;duration=seconds*1000;deadline=performance.now()+duration;
    show("game");globe.setTarget(target);
    $("round").textContent=round+" / "+config.rounds;
    $("answer").value="";$("answer").disabled=false;$("answerForm").querySelector("button").disabled=false;
    $("feedback").textContent="";scores();$("answer").focus();
    tick();timer=setInterval(tick,50);
  }
  function tick(){
    const left=Math.max(0,deadline-performance.now());
    $("time").textContent=(left/1000).toFixed(1);
    $("bar").style.transform="scaleX("+left/duration+")";
    if(left<=0){clearInterval(timer);if(role!=="client"&&phase==="playing")endRound();}
  }
  function matches(answer){return target.aliases.some(a=>WorldMap.norm(a)===WorldMap.norm(answer));}
  function judge(id,answer){
    if(phase!=="playing"||performance.now()>=deadline)return false;
    const p=players.find(p=>p.id===id);if(!p||p.solved||!matches(answer))return false;
    const remaining=Math.max(0,deadline-performance.now())/duration;
    p.solved=true;p.streak++;
    const points=Math.round((200+800*remaining)*(1+Math.min(p.streak-1,10)*.1));
    p.score+=points;
    if(id==="host"){locked=true;$("feedback").textContent="Correct! +"+points+" points.";beep(true);}
    broadcast({type:"players",players});scores();maybeAdvance();return true;
  }
  function maybeAdvance(){if(players.length&&players.every(p=>p.solved))endRound();}
  function endRound(){
    if(phase!=="playing")return;
    phase="reveal";clearInterval(timer);
    players.forEach(p=>{if(!p.solved)p.streak=0;});
    broadcast({type:"reveal",name:target.name,players});revealDisplay(target.name);
    advance=setTimeout(nextRound,2200);
  }
  function revealDisplay(n){
    phase="reveal";clearInterval(timer);locked=true;
    $("answer").disabled=true;$("answerForm").querySelector("button").disabled=true;
    $("feedback").textContent="Answer · "+n;scores();
  }
  $("answerForm").onsubmit=e=>{
    e.preventDefault();if(phase!=="playing"||locked)return;
    const value=$("answer").value.trim();if(!value)return;
    if(!matches(value)){$("feedback").textContent="Try again.";beep(false);$("answer").select();return;}
    if(role==="client"){
      send(upstream,{type:"answer",round,answer:value});locked=true;$("feedback").textContent="Correct! Answer sent.";beep(true);
    }else judge("host",value);
    $("answer").disabled=true;$("answerForm").querySelector("button").disabled=true;
  };
  function finishDisplay(){clearInterval(timer);phase="end";list("finalScores",ranked().map(p=>p.name+" · "+p.score.toLocaleString()+" pts"));show("results");}
  $("solo").onclick=()=>{cleanup();players=[{id:"host",name:name(),score:0,streak:0,solved:false}];start();};
  $("host").onclick=hostRoom;$("join").onclick=joinRoom;
  $("start").onclick=()=>{if(role==="host"&&phase==="idle")start();};
  $("leave").onclick=home;$("quit").onclick=home;$("again").onclick=home;
  $("resetView").onclick=()=>globe.reset();
  $("copy").onclick=async()=>{try{await navigator.clipboard.writeText(room);$("roomStatus").textContent="Code copied.";}catch(e){$("roomStatus").textContent="Copy the code shown above."; }};
  WorldMap.load().then(p=>{
    places=p;byId=new Map(p.map(x=>[x.id,x]));globe.setPlaces(p);
    $("solo").disabled=false;$("solo").textContent="Play solo";
    $("host").disabled=false;$("join").disabled=false;status("Map ready · "+p.length+" places.");
  }).catch(e=>{status(e.message);$("solo").textContent="Map unavailable";});
})();
