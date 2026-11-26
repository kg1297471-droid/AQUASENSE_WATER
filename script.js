const ESP32_IP = "192.168.4.1";

const DATA_URL =
  `http://${ESP32_IP}/data`;

const POLL_MS = 1000;


const $ = id =>
  document.getElementById(id);


let paused = false;

let packets = 0;

let selectedRange = 30;

let history = [];

let voltageHistory = [];

let lastTds = null;

let lastPacketAt = null;

let timer = null;


const state = {

  connected:false,

  quality:"WAITING",

  score:0

};



/* ================= BOOT ================= */

function boot(){

  let p = 0;

  const bar = $("bootBar");

  const text = $("bootText");


  const steps = [

    "INITIALIZING TELEMETRY...",

    "LOADING SENSOR CORE...",

    "STARTING VISUAL ENGINE...",

    "CHECKING ESP32 LINK...",

    "SYSTEM READY"

  ];


  const t = setInterval(()=>{

    p += 5;

    bar.style.width =
      p + "%";


    text.textContent =
      steps[
        Math.min(
          Math.floor(p / 20),
          4
        )
      ];


    if(p >= 100){

      clearInterval(t);

      setTimeout(()=>{

        $("boot")
          .classList
          .add("hide");

      },250);

    }

  },55);

}



/* ================= CLOCK ================= */

function clock(){

  $("clock").textContent =
    new Date().toLocaleTimeString(
      [],
      {
        hour:"2-digit",
        minute:"2-digit",
        second:"2-digit",
        hour12:false
      }
    );

}


setInterval(clock,1000);

clock();



/* ================= CONNECTION ================= */

function setConnection(ok){

  state.connected = ok;


  const color =
    ok
      ? "var(--green)"
      : "var(--yellow)";


  $("liveDot").style.color =
    color;

  $("sideDot").style.color =
    color;


  $("sideStatus").textContent =
    ok
      ? "ONLINE"
      : "CONNECTING";


  $("connectionText").textContent =
    ok
      ? "LIVE"
      : "CONNECTING";


  $("lastPacket").textContent =
    ok && lastPacketAt

      ? `Last packet ${
          (
            (Date.now() -
            lastPacketAt) /
            1000
          ).toFixed(1)
        }s ago`

      : "Waiting for telemetry";


  $("deviceState").textContent =
    ok
      ? "ESP32 NODE ONLINE"
      : "WAITING FOR NODE";


  $("logState").textContent =
    ok
      ? "STREAMING"
      : "READY";


  $("footerStatus").textContent =
    ok

      ? "LIVE LOCAL SENSOR NETWORK"

      : "LOCAL SENSOR NETWORK";


  $("streamHealth").textContent =
    ok

      ? "Telemetry link active"

      : "No packets received";

}



/* ================= QUALITY ================= */

function qualityFor(tds){

  if(tds < 50)

    return [
      "VERY LOW",
      78,
      "Low dissolved solids"
    ];


  if(tds < 150)

    return [
      "EXCELLENT",
      96,
      "Excellent reference band"
    ];


  if(tds < 300)

    return [
      "VERY GOOD",
      90,
      "Very good reference band"
    ];


  if(tds <= 500)

    return [
      "ACCEPTABLE",
      75,
      "Acceptable reference band"
    ];


  return [
    "HIGH TDS",
    40,
    "Above configured reference band"
  ];

}



/* ================= UPTIME ================= */

function fmtUptime(v){

  let s =
    Number(v) || 0;


  if(s > 100000)

    s /= 1000;


  s = Math.floor(s);


  const d =
    Math.floor(s / 86400);


  s %= 86400;


  const h =
    Math.floor(s / 3600);


  s %= 3600;


  const m =
    Math.floor(s / 60);


  s %= 60;


  return `${d}d ${
    String(h).padStart(2,"0")
  }h ${
    String(m).padStart(2,"0")
  }m ${
    String(s).padStart(2,"0")
  }s`;

}



/* ================= NUMBER ================= */

function num(v,digits=1){

  const n =
    Number(v);


  return Number.isFinite(n)

    ? n.toFixed(digits)

    : "--";

}



/* ================= HEALTH BARS ================= */

function updateHealthBars(){

  const box =
    $("healthBars");


  box.innerHTML = "";


  for(let i=0;i<18;i++){

    const el =
      document.createElement("i");


    el.style.height =
      (12 + Math.random()*42)
      + "px";


    el.style.opacity =
      .35 + Math.random()*.55;


    box.appendChild(el);

  }

}



/* ================= LOG ================= */

function addLog(message){

  const line =
    document.createElement("div");


  line.className =
    "log-line";


  line.textContent =
    `${
      new Date()
        .toLocaleTimeString(
          [],
          {hour12:false}
        )
    }  ${message}`;


  $("logs")
    .prepend(line);


  while(
    $("logs").children.length > 35
  ){

    $("logs")
      .lastChild
      .remove();

  }

}



/* ================= DASHBOARD ================= */

function updateDashboard(d){

  const tds =
    Number(d.tds) || 0;


  const v =
    Number(d.voltage) || 0;


  const ca =
    Number(d.calcium) || 0;


  const mg =
    Number(d.magnesium) || 0;


  const na =
    Number(d.sodium) || 0;


  const [

    quality,

    score,

    desc

  ] = qualityFor(tds);


  state.quality =
    quality;


  state.score =
    score;



  /* TDS */

  $("tdsValue")
    .textContent =
    Math.round(tds);


  $("chartCurrent")
    .textContent =
    `${Math.round(tds)} ppm`;


  $("qualityPill")
    .textContent =
    quality;


  $("qualityDetail")
    .textContent =
    desc;



  /* QUALITY */

  $("qualityScore")
    .textContent =
    score;


  $("qualityText")
    .textContent =
    desc;


  $("qualityMeter")
    .style.width =
    score + "%";



  /* VOLTAGE */

  $("voltage")
    .textContent =
    num(v,3);


  $("deviceVoltage")
    .textContent =
    `${num(v,3)} V`;



  /* MINERALS */

  $("calcium")
    .textContent =
    num(ca,1);


  $("magnesium")
    .textContent =
    num(mg,1);


  $("sodium")
    .textContent =
    num(na,1);


  $("calciumBar")
    .style.width =
    Math.min(100,ca) + "%";


  $("magnesiumBar")
    .style.width =
    Math.min(100,mg) + "%";


  $("sodiumBar")
    .style.width =
    Math.min(100,na) + "%";



  /* DEVICE */

  const ip =
    d.ip || ESP32_IP;


  $("sideIP")
    .textContent =
    ip;


  $("heroIP")
    .textContent =
    ip;


  $("deviceIP")
    .textContent =
    ip;



  $("rssi")
    .textContent =
    d.rssi !== undefined

      ? `${d.rssi} dBm`

      : "--";


  $("deviceRSSI")
    .textContent =
    d.rssi !== undefined

      ? `${d.rssi} dBm`

      : "--";



  $("uptime")
    .textContent =
    fmtUptime(d.uptime);


  $("deviceUptime")
    .textContent =
    fmtUptime(d.uptime);



  $("calibration")
    .textContent =
    d.calibrationFactor !== undefined

      ? num(
          d.calibrationFactor,
          3
        )

      : "N/A";



  /* PACKETS */

  lastPacketAt =
    Date.now();


  packets++;


  $("packetCount")
    .textContent =
    packets;


  setConnection(true);



  /* HISTORY */

  history.push({

    t:Date.now(),

    v:tds

  });


  voltageHistory.push({

    t:Date.now(),

    v:v

  });



  const cutoff =
    Date.now() -
    selectedRange * 1000;


  history =
    history.filter(
      x => x.t >= cutoff
    );


  voltageHistory =
    voltageHistory.filter(
      x => x.t >= cutoff
    );



  drawTDS();

  drawVoltageMini();

  updateTrend();



  if(packets === 1){

    addLog(
      "ESP32 telemetry link established"
    );

  }


  if(packets % 10 === 0){

    addLog(
      `Telemetry packet #${packets} received • TDS ${Math.round(tds)} ppm`
    );

  }


  updateHealthBars();

}



/* ================= FETCH ================= */

async function fetchTelemetry(){

  if(paused)
    return;


  try{

    const controller =
      new AbortController();


    const timeout =
      setTimeout(
        () =>
          controller.abort(),
        1200
      );


    const res =
      await fetch(
        `${DATA_URL}?t=${Date.now()}`,
        {
          cache:"no-store",

          signal:
            controller.signal
        }
      );


    clearTimeout(timeout);


    if(!res.ok)

      throw new Error(
        `HTTP ${res.status}`
      );


    const data =
      await res.json();


    updateDashboard(data);

  }


  catch(err){

    setConnection(false);


    if(packets === 0)

      $("lastPacket")
        .textContent =
        "Waiting for telemetry";


    if(packets > 0)

      $("lastPacket")
        .textContent =
        "Connection retrying...";

  }

}



/* ================= GRAPH ENGINE ================= */

function drawLine(
  canvasId,
  data,
  opts={}
){

  const c =
    $(canvasId);


  const ctx =
    c.getContext("2d");


  const rect =
    c.getBoundingClientRect();


  const dpr =
    window.devicePixelRatio || 1;


  c.width =
    rect.width * dpr;


  c.height =
    rect.height * dpr;


  ctx.setTransform(
    dpr,
    0,
    0,
    dpr,
    0,
    0
  );


  const w =
    rect.width;


  const h =
    rect.height;


  ctx.clearRect(
    0,
    0,
    w,
    h
  );


  if(!data.length){

    ctx.fillStyle =
      "#3f566a";


    ctx.font =
      "10px DM Mono";


    ctx.fillText(
      "WAITING FOR LIVE DATA",
      20,
      h/2
    );


    return;

  }



  const pad = {

    l:42,

    r:14,

    t:15,

    b:28

  };


  const pw =
    w -
    pad.l -
    pad.r;


  const ph =
    h -
    pad.t -
    pad.b;



  const vals =
    data.map(
      x => x.v
    );


  let min =
    Math.min(...vals);


  let max =
    Math.max(...vals);


  if(min === max){

    min -= 5;

    max += 5;

  }


  const extra =
    (max-min)*.16;


  min =
    Math.max(
      0,
      min-extra
    );


  max += extra;



  /* GRID */

  ctx.strokeStyle =
    "rgba(125,170,210,.08)";


  ctx.lineWidth = 1;


  for(let i=0;i<5;i++){

    const y =
      pad.t +
      ph*i/4;


    ctx.beginPath();

    ctx.moveTo(
      pad.l,
      y
    );


    ctx.lineTo(
      w-pad.r,
      y
    );


    ctx.stroke();


    ctx.fillStyle =
      "#526a7e";


    ctx.font =
      "9px DM Mono";


    ctx.fillText(

      Math.round(
        max -
        (max-min)*i/4
      ),

      5,

      y+3

    );

  }



  /* LINE */

  ctx.beginPath();


  data.forEach(
    (p,i)=>{

      const x =
        pad.l +
        (
          i /
          Math.max(
            1,
            data.length-1
          )
        ) * pw;


      const y =
        pad.t +
        (
          1 -
          (p.v-min) /
          (max-min)
        ) * ph;


      i

        ? ctx.lineTo(x,y)

        : ctx.moveTo(x,y);

    }
  );


  const lineGrad =
    ctx.createLinearGradient(
      0,
      0,
      w,
      0
    );


  lineGrad.addColorStop(
    0,
    "#4f7cff"
  );


  lineGrad.addColorStop(
    1,
    "#35d9ff"
  );


  ctx.strokeStyle =
    lineGrad;


  ctx.lineWidth =
    2.3;


  ctx.shadowBlur =
    12;


  ctx.shadowColor =
    "#35d9ff";


  ctx.stroke();


  ctx.shadowBlur = 0;



  /* AREA */

  if(opts.fill){

    ctx.lineTo(
      w-pad.r,
      h-pad.b
    );


    ctx.lineTo(
      pad.l,
      h-pad.b
    );


    ctx.closePath();


    const fill =
      ctx.createLinearGradient(
        0,
        pad.t,
        0,
        h
      );


    fill.addColorStop(
      0,
      "rgba(53,217,255,.14)"
    );


    fill.addColorStop(
      1,
      "rgba(53,217,255,0)"
    );


    ctx.fillStyle =
      fill;


    ctx.fill();

  }



  /* CURRENT POINT */

  const last =
    data[data.length-1];


  const lx =
    pad.l +
    (
      (data.length-1) /
      Math.max(
        1,
        data.length-1
      )
    ) * pw;


  const ly =
    pad.t +
    (
      1 -
      (last.v-min) /
      (max-min)
    ) * ph;


  ctx.beginPath();


  ctx.arc(
    lx,
    ly,
    4,
    0,
    Math.PI*2
  );


  ctx.fillStyle =
    "#35d9ff";


  ctx.shadowBlur =
    16;


  ctx.shadowColor =
    "#35d9ff";


  ctx.fill();


  ctx.shadowBlur = 0;

}



/* ================= TDS GRAPH ================= */

function drawTDS(){

  drawLine(
    "tdsChart",
    history,
    {
      fill:true
    }
  );


  if(!history.length)
    return;


  const vals =
    history.map(
      x => x.v
    );


  $("tdsMin")
    .textContent =
    Math.round(
      Math.min(...vals)
    );


  $("tdsAvg")
    .textContent =
    Math.round(
      vals.reduce(
        (a,b)=>a+b,
        0
      ) / vals.length
    );


  $("tdsMax")
    .textContent =
    Math.round(
      Math.max(...vals)
    );

}



/* ================= VOLTAGE ================= */

function drawVoltageMini(){

  drawLine(
    "voltageMini",
    voltageHistory,
    {
      fill:false
    }
  );

}



/* ================= TREND ================= */

function updateTrend(){

  if(history.length < 2){

    $("trendText")
      .textContent =
      "STANDBY";


    $("trendIcon")
      .textContent =
      "—";


    $("trendDelta")
      .textContent =
      "--";


    return;

  }


  const now =
    history[
      history.length-1
    ].v;


  const old =
    history[
      Math.max(
        0,
        history.length-10
      )
    ].v;


  const delta =
    now-old;


  const pct =
    old
      ? delta/old*100
      : 0;


  $("trendDelta")
    .textContent =
    `${
      pct >= 0
        ? "+"
        : ""
    }${pct.toFixed(1)}%`;


  if(Math.abs(pct) < 1){

    $("trendText")
      .textContent =
      "STABLE";


    $("trendIcon")
      .textContent =
      "→";

  }


  else if(pct > 0){

    $("trendText")
      .textContent =
      "RISING";


    $("trendIcon")
      .textContent =
      "↗";

  }


  else{

    $("trendText")
      .textContent =
      "FALLING";


    $("trendIcon")
      .textContent =
      "↘";

  }

}



/* ================= CSV ================= */

function exportCSV(){

  if(!history.length){

    toast(
      "No telemetry history to export"
    );

    return;

  }


  let csv =
    "timestamp,tds_ppm\n";


  history.forEach(x=>{

    csv +=
      `${new Date(x.t).toISOString()},${x.v.toFixed(2)}\n`;

  });


  const blob =
    new Blob(
      [csv],
      {
        type:"text/csv"
      }
    );


  const url =
    URL.createObjectURL(blob);


  const a =
    document.createElement("a");


  a.href =
    url;


  a.download =
    "aquasense-telemetry.csv";


  a.click();


  URL.revokeObjectURL(url);


  toast(
    "Telemetry CSV exported"
  );

}



/* ================= TOAST ================= */

function toast(msg){

  const el =
    $("toast");


  el.textContent =
    msg;


  el.classList.add(
    "show"
  );


  setTimeout(
    () =>
      el.classList.remove(
        "show"
      ),
    1800
  );

}



/* ================= BUTTONS ================= */

$("pauseBtn").onclick = ()=>{

  paused =
    !paused;


  $("pauseBtn")
    .textContent =
    paused

      ? "RESUME STREAM"

      : "PAUSE STREAM";


  toast(
    paused

      ? "Telemetry paused"

      : "Telemetry resumed"
  );

};



$("exportBtn").onclick =
  exportCSV;



$("refreshBtn").onclick = ()=>{

  toast(
    "Refreshing telemetry"
  );


  fetchTelemetry();

};



/* ================= RANGE ================= */

document
  .querySelectorAll(".range")
  .forEach(btn=>{

    btn.onclick = ()=>{

      document
        .querySelectorAll(".range")
        .forEach(
          x =>
            x.classList
             .remove("active")
        );


      btn.classList
        .add("active");


      selectedRange =
        Number(
          btn.dataset.range
        );


      const cutoff =
        Date.now() -
        selectedRange*1000;


      history =
        history.filter(
          x => x.t >= cutoff
        );


      voltageHistory =
        voltageHistory.filter(
          x => x.t >= cutoff
        );


      drawTDS();

      drawVoltageMini();

    };

  });



/* ================= RESIZE ================= */

window.addEventListener(
  "resize",
  ()=>{
    drawTDS();
    drawVoltageMini();
  }
);



/* ================= START ================= */

boot();

updateHealthBars();

setConnection(false);


addLog(
  "AquaSense command center initialized"
);


addLog(
  `Target node configured: ${ESP32_IP}`
);


fetchTelemetry();


timer =
  setInterval(
    fetchTelemetry,
    POLL_MS
  );