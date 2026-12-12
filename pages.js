/* =====================================================
   STABILIZER MONITORING - DEVICES / HISTORY / ALARMS
   Data simulasi. Ganti fungsi di bagian "SUMBER DATA"
   dengan fetch() ke API / MQTT ESP32 saat sudah siap.
===================================================== */

// ---------- SUMBER DATA (SIMULASI) ----------
const devices = [
  {id:"STB-ESP32-001",phase:"3 Phase",nominal:380,location:"Panel Utama - Gedung A",fw:"v0.1.3",uptime:1520,online:true,input:398.2,output:383.4,current:42.5,frequency:50,temperature:42}
];

// Batas alarm (persen dari nominal tegangan, dll.)
const LIMIT = {voltWarn:0.05, voltCrit:0.10, tempWarn:55, tempCrit:65, freqDev:0.5, currentMax:60};

const rnd = (v,r)=> v + (Math.random()-0.5)*r;
const f1 = v => Number(v).toFixed(1);
const fmtTime = d => d.toLocaleString("id-ID",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit",second:"2-digit"});

function simulate(){
  devices.forEach(d=>{
    if(!d.online) return;
    d.input=rnd(d.input,d.nominal*0.02); d.output=rnd(d.output,1);
    d.current=Math.max(0,rnd(d.current,2.5)); d.frequency=rnd(d.frequency,0.2);
    d.temperature=rnd(d.temperature,1.3); d.uptime+=5/60;
  });
}

function deviceStatus(d){
  if(!d.online) return "OFFLINE";
  const dev=Math.abs(d.output-d.nominal)/d.nominal;
  if(dev>LIMIT.voltCrit||d.temperature>LIMIT.tempCrit) return "CRITICAL";
  if(dev>LIMIT.voltWarn||d.temperature>LIMIT.tempWarn||d.current>LIMIT.currentMax) return "WARNING";
  return "ONLINE";
}
const badge = t => `<span class="badge b-${t.toLowerCase().split(" ")[0]}">${t}</span>`;
const $ = id => document.getElementById(id);
const fillDeviceSelect = (sel, withAll) => sel.innerHTML += devices.map(d=>`<option value="${d.id}">${d.id} (${d.phase})</option>`).join("");

// ===================== DEVICE (STABILIZER TERPASANG) =====================
// Ubah data ini sesuai stabilizer yang kamu pakai
const stabilizer = {
  ref: devices[0],                 // data live yang dipakai
  brand:"Arakawa", model:"Servo Motor Stabilizer", series:"ARK-SVC 30 kVA",
  serial:"ARK-2026-03-0001", capacity:"30 kVA", phase:"3 Phase 4 Wire",
  inputRange:"304 - 456 V", outputNominal:"380 V ±1%", freqRange:"50 Hz ±2 Hz",
  correction:"Servo motor + variac", responseTime:"< 1 detik", cooling:"Fan (forced air)",
  protection:"Over/Under Voltage, Overload, Short Circuit, Phase Loss, Over Temp",
  installDate:"12 Mar 2026", location:"Panel Utama - Gedung A", technician:"-",
  lastService:"10 Nov 2026", nextService:"10 Mei 2027",
  esp:{id:"STB-ESP32-001", fw:"v0.1.3", ip:"192.168.1.45", protocol:"MQTT / Wi-Fi"}
};
const row=(k,v)=>`<div class="row"><span>${k}</span><strong style="text-align:right">${v}</strong></div>`;
function renderDevices(){
  const d=stabilizer.ref, st=deviceStatus(d), s=stabilizer;
  const load=Math.min(100,(Math.sqrt(3)*d.output*d.current/1000)/30*100);
  $("devModel").textContent=`${s.brand} ${s.series}`;
  $("devSub").textContent=`${s.model} · ${s.capacity} · ${s.phase} · S/N ${s.serial}`;
  $("devStatus").innerHTML=badge(st);
  $("devLive").innerHTML=[["Output Voltage",f1(d.output),"V"],["Load Current",f1(d.current),"A"],
    ["Beban Terpakai",f1(load),"%"],["Temperature",f1(d.temperature),"°C"]]
    .map(([l,v,u])=>`<div class="card"><p>${l}</p><h2>${v} <span>${u}</span></h2><small>Live</small></div>`).join("");
  $("devSpec").innerHTML=row("Kapasitas",s.capacity)+row("Sistem",s.phase)+row("Range Input",s.inputRange)+
    row("Output Nominal",s.outputNominal)+row("Frekuensi",s.freqRange)+row("Metode Koreksi",s.correction)+
    row("Waktu Respon",s.responseTime)+row("Pendingin",s.cooling)+row("Proteksi",s.protection);
  const ok=t=>`<span class="badge b-online">${t}</span>`, warn=t=>`<span class="badge b-warning">${t}</span>`;
  $("devHealth").innerHTML=row("Servo Motor",ok("NORMAL"))+row("Relay Bypass",ok("STANDBY"))+
    row("Kontaktor Output",ok("ON"))+row("Fan Pendingin",d.temperature>LIMIT.tempWarn?warn("HIGH SPEED"):ok("RUNNING"))+
    row("Sensor Suhu",f1(d.temperature)+" °C")+row("Rasio Beban",load>90?warn(f1(load)+" %"):ok(f1(load)+" %"));
  $("devConn").innerHTML=row("Device ID",s.esp.id)+row("Firmware",s.esp.fw)+row("IP Address",s.esp.ip)+
    row("Protokol",s.esp.protocol)+row("Sinyal Wi-Fi",Math.round(rnd(-58,6))+" dBm")+
    row("Uptime",Math.floor(d.uptime/60)+" jam "+Math.floor(d.uptime%60)+" menit")+row("Update Terakhir",fmtTime(new Date()));
  $("devInstall").innerHTML=row("Lokasi",s.location)+row("Tanggal Instalasi",s.installDate)+
    row("Servis Terakhir",s.lastService)+row("Servis Berikutnya",s.nextService)+row("Teknisi",s.technician);
}

// ===================== HISTORICAL =====================
let historyData=[], historyChart;
function generateHistory(dev,hours){
  // Simulasi: 1 titik tiap (hours*60/120) menit -> 120 titik
  const pts=120, step=hours*3600e3/pts, now=Date.now(), out=[];
  let v={input:dev.nominal*1.03,output:dev.nominal,current:dev.current||20,frequency:50,temperature:dev.temperature||40};
  for(let i=pts;i>=0;i--){
    v={input:rnd(v.input,dev.nominal*0.015),output:dev.nominal+rnd(0,dev.nominal*0.01),current:Math.max(0,rnd(v.current,2)),
       frequency:50+rnd(0,0.2),temperature:Math.min(70,Math.max(25,rnd(v.temperature,1)))};
    out.push({t:new Date(now-i*step),...v});
  }
  return out;
}
function renderHistory(){
  const dev=devices[0], p=$("hParam").value;
  historyData=generateHistory(dev,+$("hRange").value);
  const map={voltage:[["Input Voltage","input","#38bdf8"],["Output Voltage","output","#36d399"]],
             current:[["Load Current (A)","current","#fbbf24"]],frequency:[["Frequency (Hz)","frequency","#38bdf8"]],
             temperature:[["Temperature (°C)","temperature","#fb7185"]]}[p];
  const key=map[map.length-1][1], vals=historyData.map(r=>r[key]);
  const avg=vals.reduce((a,b)=>a+b,0)/vals.length;
  $("hTitle").textContent="Trend "+$("hParam").selectedOptions[0].text;
  $("hStats").innerHTML=[["Minimum",Math.min(...vals)],["Maksimum",Math.max(...vals)],["Rata-rata",avg],["Jumlah Data",vals.length]]
    .map(([l,v])=>`<div class="card"><p>${l}</p><h2>${l==="Jumlah Data"?v:f1(v)}</h2><small>${map[map.length-1][0]}</small></div>`).join("");

  if(historyChart) historyChart.destroy();
  historyChart=new Chart($("historyChart"),{type:"line",
    data:{labels:historyData.map(r=>fmtTime(r.t)),datasets:map.map(([l,k,c])=>({label:l,data:historyData.map(r=>r[k]),borderColor:c,backgroundColor:c,pointRadius:0,tension:.3}))},
    options:{animation:false,plugins:{legend:{labels:{color:"#cbd5e1"}}},
      scales:{x:{ticks:{color:"#8ea3bd",maxTicksLimit:8},grid:{color:"#263b55"}},y:{ticks:{color:"#8ea3bd"},grid:{color:"#263b55"}}}}});

  $("hTable").innerHTML=historyData.slice().reverse().slice(0,50).map(r=>`<tr><td>${fmtTime(r.t)}</td><td>${f1(r.input)}</td><td>${f1(r.output)}</td><td>${f1(r.current)}</td><td>${f1(r.frequency)}</td><td>${f1(r.temperature)}</td></tr>`).join("");
}
function exportCsv(){
  const csv="timestamp,input_v,output_v,current_a,frequency_hz,temperature_c\n"+
    historyData.map(r=>[r.t.toISOString(),f1(r.input),f1(r.output),f1(r.current),f1(r.frequency),f1(r.temperature)].join(",")).join("\n");
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));
  a.download=`history_${devices[0].id}_${$("hRange").value}h.csv`; a.click();
}

// ===================== ALARM & EVENTS =====================
let alarms=[], alarmId=1;
function addAlarm(dev,event,value,severity,time=new Date()){
  alarms.unshift({id:alarmId++,time,device:dev,event,value,severity,status:severity==="INFO"?"ACKNOWLEDGED":"ACTIVE"});
}
function seedAlarms(){
  const m=60e3, n=Date.now();
  const id=devices[0].id;
  addAlarm(id,"Komunikasi ESP32 Terputus","-","CRITICAL",new Date(n-300*m));
  addAlarm(id,"Komunikasi ESP32 Pulih","-","INFO",new Date(n-290*m));
  addAlarm(id,"Over Voltage Input","421.5 V","WARNING",new Date(n-95*m));
  addAlarm(id,"High Temperature","57.2 °C","WARNING",new Date(n-40*m));
  alarms.forEach(a=>{ if(a.time<n-60*m) a.status="ACKNOWLEDGED"; });
  alarms.sort((a,b)=>b.time-a.time);
}
function checkAlarms(){
  [devices[0]].forEach(d=>{
    const hasActive=e=>alarms.some(a=>a.device===d.id&&a.event===e&&a.status==="ACTIVE");
    const dev=(d.output-d.nominal)/d.nominal;
    const ev=dev>0?"Over Voltage Output":"Under Voltage Output";
    if(Math.abs(dev)>LIMIT.voltWarn&&!hasActive(ev)) addAlarm(d.id,ev,f1(d.output)+" V",Math.abs(dev)>LIMIT.voltCrit?"CRITICAL":"WARNING");
    if(d.temperature>LIMIT.tempWarn&&!hasActive("High Temperature")) addAlarm(d.id,"High Temperature",f1(d.temperature)+" °C",d.temperature>LIMIT.tempCrit?"CRITICAL":"WARNING");
    if(Math.abs(d.frequency-50)>LIMIT.freqDev&&!hasActive("Frequency Deviation")) addAlarm(d.id,"Frequency Deviation",f1(d.frequency)+" Hz","WARNING");
    if(d.current>LIMIT.currentMax&&!hasActive("Overload")) addAlarm(d.id,"Overload",f1(d.current)+" A","CRITICAL");
  });
}
function renderAlarms(){
  const act=alarms.filter(a=>a.status==="ACTIVE");
  const c=s=>act.filter(a=>a.severity===s).length;
  $("alarmSummary").innerHTML=[["Alarm Aktif",act.length,act.length?"warning":""],["Critical",c("CRITICAL"),c("CRITICAL")?"critical":""],
    ["Warning",c("WARNING"),c("WARNING")?"warning":""],["Total Event",alarms.length,""]]
    .map(([l,v,k])=>`<div class="card ${k}"><p>${l}</p><h2>${v}</h2><small>Sejak sistem berjalan</small></div>`).join("");
  const fs=$("fSeverity").value, fst=$("fStatus").value;
  const rows=alarms.filter(a=>(!fs||a.severity===fs)&&(!fst||a.status===fst));
  $("alarmTable").innerHTML=rows.length?rows.map(a=>`<tr><td>${fmtTime(a.time)}</td><td>${a.event}</td><td>${a.value}</td>
    <td>${badge(a.severity)}</td><td>${a.status==="ACTIVE"?'<span class="badge b-warning">ACTIVE</span>':'<span class="badge b-ack">ACK</span>'}</td>
    <td>${a.status==="ACTIVE"?`<button class="btn small" onclick="ack(${a.id})">Ack</button>`:""}</td></tr>`).join("")
    :`<tr><td colspan="6" class="empty">Tidak ada event yang sesuai filter</td></tr>`;
}
function ack(id){ const a=alarms.find(x=>x.id===id); if(a) a.status="ACKNOWLEDGED"; renderAlarms(); }

// ===================== ROUTER HALAMAN =====================
const page=document.querySelector("main").dataset.page;
if(page==="Devices"){
  renderDevices(); setInterval(()=>{simulate();renderDevices();},5000);
}
if(page==="Historical"){
  $("hDevName").textContent=devices[0].id;
  ["hParam","hRange"].forEach(id=>$(id).addEventListener("change",renderHistory));
  $("exportCsv").addEventListener("click",exportCsv);
  renderHistory();
}
if(page==="Alarms"){
  seedAlarms();
  ["fSeverity","fStatus"].forEach(id=>$(id).addEventListener("change",renderAlarms));
  $("ackAll").addEventListener("click",()=>{alarms.forEach(a=>a.status="ACKNOWLEDGED");renderAlarms();});
  renderAlarms();
  setInterval(()=>{simulate();checkAlarms();renderAlarms();},5000);
}
console.log("Page loaded:",page);
