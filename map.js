/* Natural Earth TopoJSON reader and lightweight orthographic globe. */
"use strict";
const WorldMap = (() => {
  const rad = Math.PI / 180;
  const extra = [
    ["Åland Islands",20,60.2,"Aland|Aland Islands|Ahvenanmaa"],
    ["Andorra",1.6,42.55],["Liechtenstein",9.55,47.15],
    ["Monaco",7.42,43.74],["San Marino",12.46,43.94],
    ["Vatican City",12.45,41.9,"Vatican|Holy See"],
    ["Malta",14.4,35.9],["Singapore",103.82,1.35],
    ["Bahrain",50.55,26.05],["Maldives",73.2,3.2],
    ["Seychelles",55.5,-4.6],["Mauritius",57.55,-20.2],
    ["Comoros",43.3,-11.7],["Sao Tome and Principe",6.7,0.3],
    ["Cape Verde",-23.6,15.1,"Cabo Verde"],["Samoa",-172.1,-13.8],
    ["Tonga",-175.2,-21.2],["Tuvalu",179.2,-8.5],
    ["Nauru",166.9,-0.5],["Palau",134.6,7.5],["Kiribati",173,1.5],
    ["Marshall Islands",171.2,7.1],["Micronesia",158.2,6.9,"Federated States of Micronesia"],
    ["Brunei",114.7,4.5],["Timor-Leste",125.6,-8.8,"East Timor"],
    ["Barbados",-59.55,13.15],["Dominica",-61.36,15.4],
    ["Grenada",-61.7,12.1],["Saint Lucia",-61,13.9],
    ["Saint Vincent and the Grenadines",-61.2,13.2,"Saint Vincent"],
    ["Antigua and Barbuda",-61.8,17.1,"Antigua"],["Saint Kitts and Nevis",-62.7,17.3],
    ["Aruba",-70,12.5],["Curaçao",-69,12.2,"Curacao"],
    ["Bermuda",-64.75,32.3],["Cayman Islands",-81.2,19.3],
    ["Faroe Islands",-6.8,62,"Faroes"],["Gibraltar",-5.35,36.14],
    ["Guernsey",-2.58,49.45],["Jersey",-2.13,49.22],["Isle of Man",-4.55,54.2],
    ["Hong Kong",114.17,22.3],["Macau",113.55,22.2,"Macao"],
    ["Puerto Rico",-66.45,18.2],["Guam",144.8,13.45],
    ["French Polynesia",-149.4,-17.7,"Tahiti"],["New Caledonia",165.6,-21.3],
    ["Falkland Islands",-59,-51.8,"Malvinas"],["Greenland",-42,72]
  ];
  const aliases = {
    "United States of America":["United States","USA","US","America"],
    "United Kingdom":["UK","Britain","Great Britain"],
    "Russian Federation":["Russia"],"Russia":["Russian Federation"],
    "South Korea":["Republic of Korea","Korea"],"North Korea":["DPRK"],
    "Czechia":["Czech Republic"],"Türkiye":["Turkey","Turkiye"],
    "Democratic Republic of the Congo":["DR Congo","DRC","Congo Kinshasa"],
    "Republic of the Congo":["Congo Brazzaville","Congo"],
    "Côte d'Ivoire":["Ivory Coast"],"Eswatini":["Swaziland"],
    "Myanmar":["Burma"],"North Macedonia":["Macedonia"],
    "The Bahamas":["Bahamas"],"Bahamas":["The Bahamas"],
    "W. Sahara":["Western Sahara"],"Dominican Rep.":["Dominican Republic"],
    "Central African Rep.":["Central African Republic"],
    "Eq. Guinea":["Equatorial Guinea"],"Solomon Is.":["Solomon Islands"],
    "S. Sudan":["South Sudan"],"Bosnia and Herz.":["Bosnia and Herzegovina","Bosnia"],
    "Czech Rep.":["Czechia","Czech Republic"],"Dem. Rep. Congo":["DR Congo","DRC"],
    "eSwatini":["Eswatini","Swaziland"],"Cape Verde":["Cabo Verde"],
    "São Tomé and Principe":["Sao Tome and Principe"]
  };
  const norm = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
  function decode(t) {
    let sx=1,sy=1,tx=0,ty=0;
    if(t.transform){[sx,sy]=t.transform.scale;[tx,ty]=t.transform.translate;}
    const arcs=t.arcs.map(a=>{
      let x=0,y=0;
      return a.map(p=>{
        if(t.transform){x+=p[0];y+=p[1];return [x*sx+tx,y*sy+ty];}
        return p;
      });
    });
    function ring(ids){
      let out=[];
      ids.forEach(i=>{let a=i<0?arcs[~i].slice().reverse():arcs[i];out.push(...(out.length?a.slice(1):a));});
      // Remove sub-pixel detail at world scale while keeping the ring closed.
      if(out.length<8)return out;
      const simple=[out[0]];let last=out[0];
      for(let j=1;j<out.length-1;j++){
        const p=out[j];
        if((p[0]-last[0])**2+(p[1]-last[1])**2>=.0081){simple.push(p);last=p;}
      }
      simple.push(out[out.length-1]);
      return simple.length>=4?simple:out;
    }
    const places=t.objects.countries.geometries.filter(g=>g.properties?.name!=="Antarctica").map(g=>{
      let polys=(g.type==="Polygon"?[g.arcs]:g.arcs).map(p=>p.map(ring));
      let name=g.properties.name;
      return {id:String(g.id??name),name,polys,aliases:[name,...(aliases[name]||[])]};
    });
    for(const [name,lon,lat,alt=""] of extra){
      const names=[name,...alt.split("|").filter(Boolean)];
      let found=places.find(p=>p.aliases.some(a=>names.some(b=>norm(a)===norm(b))));
      if(found) found.aliases.push(...names);
      else places.push({id:"extra:"+name,name,point:[lon,lat],polys:[],aliases:names,territory:true});
    }
    const sovereign=new Set(("Afghanistan|Albania|Algeria|Andorra|Angola|Antigua and Barbuda|Argentina|Armenia|Australia|Austria|Azerbaijan|Bahamas|Bahrain|Bangladesh|Barbados|Belarus|Belgium|Belize|Benin|Bhutan|Bolivia|Bosnia and Herzegovina|Botswana|Brazil|Brunei|Bulgaria|Burkina Faso|Burundi|Cabo Verde|Cambodia|Cameroon|Canada|Central African Republic|Chad|Chile|China|Colombia|Comoros|Congo|Costa Rica|Croatia|Cuba|Cyprus|Czechia|Denmark|Djibouti|Dominica|Dominican Republic|Ecuador|Egypt|El Salvador|Equatorial Guinea|Eritrea|Estonia|Eswatini|Ethiopia|Fiji|Finland|France|Gabon|Gambia|Georgia|Germany|Ghana|Greece|Grenada|Guatemala|Guinea|Guinea-Bissau|Guyana|Haiti|Honduras|Hungary|Iceland|India|Indonesia|Iran|Iraq|Ireland|Israel|Italy|Jamaica|Japan|Jordan|Kazakhstan|Kenya|Kiribati|Kuwait|Kyrgyzstan|Laos|Latvia|Lebanon|Lesotho|Liberia|Libya|Liechtenstein|Lithuania|Luxembourg|Madagascar|Malawi|Malaysia|Maldives|Mali|Malta|Marshall Islands|Mauritania|Mauritius|Mexico|Micronesia|Moldova|Monaco|Mongolia|Montenegro|Morocco|Mozambique|Myanmar|Namibia|Nauru|Nepal|Netherlands|New Zealand|Nicaragua|Niger|Nigeria|North Korea|North Macedonia|Norway|Oman|Pakistan|Palau|Panama|Papua New Guinea|Paraguay|Peru|Philippines|Poland|Portugal|Qatar|Romania|Russia|Rwanda|Saint Kitts and Nevis|Saint Lucia|Saint Vincent and the Grenadines|Samoa|San Marino|Sao Tome and Principe|Saudi Arabia|Senegal|Serbia|Seychelles|Sierra Leone|Singapore|Slovakia|Slovenia|Solomon Islands|Somalia|South Africa|South Korea|South Sudan|Spain|Sri Lanka|Sudan|Suriname|Sweden|Switzerland|Syria|Tajikistan|Tanzania|Thailand|Timor-Leste|Togo|Tonga|Trinidad and Tobago|Tunisia|Turkey|Turkmenistan|Tuvalu|Uganda|Ukraine|United Arab Emirates|United Kingdom|United States|Uruguay|Uzbekistan|Vanuatu|Vatican City|Venezuela|Vietnam|Yemen|Zambia|Zimbabwe|Democratic Republic of the Congo|Republic of the Congo|Côte d'Ivoire|Palestine").split("|").map(norm));
    for(const p of places){
      p.territory=!p.aliases.some(a=>sovereign.has(norm(a)));
      if(!p.point) p.point=centroid(p.polys);
    }
    return places;
  }
  function centroid(polys){
    let best=-1,point=[0,0];
    for(const poly of polys){
      const ring=poly[0]; if(!ring.length)continue;
      let prev=ring[0][0], pts=ring.map(([x,y])=>{while(x-prev>180)x-=360;while(x-prev< -180)x+=360;prev=x;return [x,y];});
      let a=0,cx=0,cy=0;
      for(let i=0;i<pts.length;i++){
        let [x,y]=pts[i],[u,v]=pts[(i+1)%pts.length],k=x*v-u*y;
        a+=k;cx+=(x+u)*k;cy+=(y+v)*k;
      }
      if(Math.abs(a)>best && Math.abs(a)>1e-10){best=Math.abs(a);point=[cx/(3*a),cy/(3*a)];}
    }
    return [((point[0]+540)%360)-180,point[1]];
  }
  async function load(){
    const urls=["./assets/countries-50m.json","https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json","https://unpkg.com/world-atlas@2/countries-50m.json"];
    for(const url of urls){
      try{
        const r=await fetch(url,{signal:AbortSignal.timeout(12000)});
        if(!r.ok)continue;
        const data=await r.json();
        if(data.objects?.countries) return decode(data);
      }catch(e){/* Try the next source. */}
    }
    throw new Error("Map data could not be loaded. Check your connection or run the asset download step in README.");
  }
  function globe(canvas){
    const ctx=canvas.getContext("2d");
    let places=[],target=null,lon=0,lat=15,zoom=1,drag=null,frame=0;
    function request(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw();});}
    function draw(){
      const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
      const d=Math.min(devicePixelRatio||1,2);
      canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);ctx.setTransform(d,0,0,d,0,0);
      const cx=w/2,cy=h/2,R=Math.min(w,h)*0.43*zoom;
      const l=lon*rad,b=lat*rad,cb=Math.cos(b),sb=Math.sin(b);
      function project(p){
        let a=p[0]*rad-l,t=p[1]*rad,ct=Math.cos(t);
        return [ct*Math.sin(a),sb*ct*Math.cos(a)-cb*Math.sin(t),sb*Math.sin(t)+cb*ct*Math.cos(a)];
      }
      const xy=p=>[cx+R*p[0],cy+R*p[1]];
      ctx.clearRect(0,0,w,h);
      ctx.beginPath();ctx.arc(cx,cy,R,0,Math.PI*2);ctx.fillStyle="#173b58";ctx.fill();
      ctx.save();ctx.clip();
      ctx.strokeStyle="#31546d";ctx.lineWidth=.65;
      function line(points){
        ctx.beginPath();let pen=false;
        for(const p of points){let q=project(p),[x,y]=xy(q);if(q[2]>=0){if(pen)ctx.lineTo(x,y);else ctx.moveTo(x,y);pen=true;}else pen=false;}
        ctx.stroke();
      }
      for(let y=-75;y<=75;y+=15)line(Array.from({length:181},(_,i)=>[-180+i*2,y]));
      for(let x=-180;x<180;x+=15)line(Array.from({length:91},(_,i)=>[x,-90+i*2]));
      function path(ring){
        const pts=ring.map(project);if(pts.length<3)return;
        let start=pts.findIndex(p=>p[2]>=0);if(start<0)return;
        let prev=pts[start];ctx.moveTo(...xy(prev));
        let exit=null;
        for(let j=1;j<=pts.length;j++){
          let cur=pts[(start+j)%pts.length];
          if((prev[2]>=0)!==(cur[2]>=0)){
            let t=prev[2]/(prev[2]-cur[2]);
            let q=prev.map((v,i)=>v+t*(cur[i]-v));
            let ang=Math.atan2(q[1],q[0]);q=[Math.cos(ang),Math.sin(ang),0];
            if(prev[2]>=0){ctx.lineTo(...xy(q));exit=ang;}
            else{
              if(exit!==null){
                let delta=ang-exit;while(delta>Math.PI)delta-=2*Math.PI;while(delta< -Math.PI)delta+=2*Math.PI;
                ctx.arc(cx,cy,R,exit,exit+delta,delta<0);
              }
              ctx.lineTo(...xy(q));exit=null;
            }
          }
          if(cur[2]>=0)ctx.lineTo(...xy(cur));
          prev=cur;
        }
        ctx.closePath();
      }
      function drawPlace(p,active){
        ctx.fillStyle=active?"#ffbd55":"#527d79";ctx.strokeStyle=active?"#ffe0a2":"#9ab1a5";ctx.lineWidth=active?1.6:.55;
        for(const poly of p.polys){
          ctx.beginPath();for(const ring of poly)path(ring);ctx.fill("evenodd");ctx.stroke();
        }
        if(!p.polys.length){let q=project(p.point);if(q[2]>0){ctx.beginPath();ctx.arc(...xy(q),active?6:2,0,Math.PI*2);ctx.fill();}}
      }
      for(const p of places)if(p!==target)drawPlace(p,false);
      if(target){
        drawPlace(target,true);
        const size=target.polys.reduce((m,poly)=>{
          const r=poly[0];if(!r.length)return m;
          const q=project(r[0]);let d=0;
          for(const v of r){const u=project(v);d=Math.max(d,Math.hypot(u[0]-q[0],u[1]-q[1]));}
          return Math.max(m,d*R);
        },0);
        if(size<9){let q=project(target.point);if(q[2]>0){ctx.beginPath();ctx.arc(...xy(q),11,0,Math.PI*2);ctx.strokeStyle="#ffbd55";ctx.lineWidth=2;ctx.stroke();}}
      }
      ctx.restore();ctx.beginPath();ctx.arc(cx,cy,R,0,Math.PI*2);ctx.strokeStyle="#48718b";ctx.lineWidth=1;ctx.stroke();
    }
    function reset(){if(target){[lon,lat]=target.point;}zoom=1;request();}
    canvas.addEventListener("pointerdown",e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);});
    canvas.addEventListener("pointermove",e=>{if(!drag)return;lon-=(e.clientX-drag[0])*.35/zoom;lat=Math.max(-89,Math.min(89,lat+(e.clientY-drag[1])*.35/zoom));drag=[e.clientX,e.clientY];request();});
    for(const event of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(event,()=>drag=null);
    canvas.addEventListener("wheel",e=>{e.preventDefault();zoom=Math.max(.75,Math.min(3,zoom*Math.exp(-e.deltaY*.001)));request();},{passive:false});
    new ResizeObserver(request).observe(canvas);
    return {setPlaces:p=>{places=p;request();},setTarget:p=>{target=p;reset();},reset};
  }
  return {load,norm,globe,decode};
})();
