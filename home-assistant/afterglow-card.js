// Home Assistant Lovelace card. No direct bridge access or embedded credentials.
const covers = new Map([['Pacific coast','coast'],['Modern masters','modern'],
  ['Monet • Haystacks','wheat'],['Soft signals','sun'],['Van Gogh','crows'],
  ['Fuji in blue','fuji'],['Snow and mist','mist'],['Salt air','sail'],
  ['Monet • Water and light','pond'],['Night garden','garden'],
  ['Color in concert', 'concert'],
  ['Paris to the coast', 'harbor'],
  ['The great outdoors', 'autumn'],
  ['The Grand Tour', 'venice'],
  ['Sunday by the river', 'sunday'],
  ['Color and form', 'hills'], ['Tidelands','tidelands'], ['Paper tides','paper'],
  ['Water and Weather','weather'],['Painted hours','hours']]);
const ratings={love:'Love',more:'More like this',less:'Less often',hide:'Never show',normal:'Clear rating'};
const periods=[['morning','7 am'],['day','10 am'],['evening','6 pm'],['night','10 pm']];
const effects=[['glow','Picture light'],['texture','Paint texture'],['direction','Direction'],['warmth','Warmth'],['spread','Spread']];
function lightLabel(key,value){
  const offset=Number(value)-100;
  if(key==='direction') return offset ? Math.abs(offset)+(offset<0?' L':' R') : 'Center';
  if(key==='warmth') return offset ? Math.abs(offset)+(offset<0?' cool':' warm') : 'Soft';
  return value+'%';
}
const image = name => '/local/afterglow/'+(covers.get(name)||'coast')+'.jpg';

class AfterglowCard extends HTMLElement {
  setConfig(config) {
    this.rooms = {
      living:{name:'Living room', model:'CU7000', tv:config.tv},
      family:{name:'Family room', model:'QN90H', tv:config.family_tv}
    };
    this.room ||= 'living';
    this.drafts ||= {};
    this.lightCache ||= {};
    this.lightTicket ||= 0;
    if (this.shadowRoot) return;
    const root = this.attachShadow({mode:'open'});
    this.el = selector => root.querySelector(selector);
    root.innerHTML = `
      <style>
      :host{display:block;--ink:#193a3e;--paper:#fff3dc;--rust:#963f24;color:var(--paper);
        font:16px/1.4 system-ui,sans-serif;container-type:inline-size;background:#102b30}
      *{box-sizing:border-box} [hidden]{display:none!important}
      section{--gap:clamp(10px,1.25cqw,26px);min-height:calc(100vh - 56px);min-height:calc(100dvh - var(--header-height,56px));
        display:grid;grid-template-columns:clamp(300px,27cqw,440px) minmax(0,1fr);grid-template-rows:auto auto 1fr;
        gap:0 var(--gap);padding:0 var(--gap) var(--gap)}
      nav,#feedback{grid-column:1/-1}
      nav{display:flex;gap:8px;align-items:center;padding:10px 0}
      h1,h2{font:normal 26px/1.1 Georgia,serif;margin:0}
      h1{font-size:clamp(30px,3cqw,46px);margin-right:auto;letter-spacing:-1px}
      h1:before{content:'◒';color:#f4ab62;margin-right:10px}
      small{font:bold 11px/1.3 system-ui;letter-spacing:1.5px;text-transform:uppercase}
      button,select,textarea{font:inherit;color:inherit}button,select{cursor:pointer;border:0;border-radius:24px;
        padding:10px 16px;background:var(--paper);color:var(--ink);font-size:14px;font-weight:650;min-height:40px}
      button:disabled{cursor:default;opacity:.65}button:not(:disabled):hover{filter:brightness(1.1)}
      :focus-visible{outline:3px solid #e9834f;outline-offset:3px}
      nav button{background:#224349;color:inherit;border-radius:13px;text-align:left;padding:6px 20px}
      nav span{display:block;font-size:12px;font-weight:450}
      nav [aria-pressed=true],#lamp[aria-pressed=true],#auto[aria-pressed=true],#resume[aria-pressed=true],#playMix{background:#f4b975;color:#132f34}
      #compose{background:transparent;border:1px solid #fff5;text-align:center}
      aside{border-radius:18px;background:#193b40;overflow:hidden;display:flex;flex-direction:column}
      header{background:linear-gradient(0deg,#04191df5,#10272e88),var(--cover) center/cover;display:flex;flex-direction:column;
        justify-content:flex-end;flex:1 0 auto;padding:var(--gap);gap:8px;min-height:145px}
      #status,#title{margin:0;text-shadow:0 1px 4px #000}
      #status{font:clamp(19px,1.6cqw,26px)/1.15 Georgia,serif}
      #title{font-size:14px}#title:empty{display:none}
      #playback{display:grid;gap:5px;grid-template-columns:42px 1fr 42px minmax(0,1.5fr)}
      #playback button,#playback select{padding:6px 3px;min-width:0;text-align:center}
      #previous,#next{font-size:20px}
      #playback select{background:#17373b;color:var(--paper);border:1px solid #ffffff80}
      article{display:flex;flex-direction:column;gap:10px;min-width:0}
      #mix,#mixTools{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
      #mix h2{margin-right:auto}
      #mix button{padding:8px 14px}
      #mixHint,#light span,#wakeOptions span{color:#ccdad5;font-size:13px}
      #list{flex:1;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));grid-auto-rows:minmax(94px,1fr);gap:clamp(9px,.9cqw,18px)}
      #list button{display:flex;align-items:end;text-align:left;font:clamp(16px,1.25cqw,23px)/1.12 Georgia,serif;
        color:white;background:#193b40;overflow:hidden;padding:0;border-radius:12px;position:relative;overflow-wrap:anywhere}
      #list img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
      #list span{position:relative;width:100%;padding:32px 10px 10px;text-shadow:0 1px 4px #000;
        background:linear-gradient(transparent,#061719bd 65%,#061719ed)}
      #list [aria-pressed=true]{box-shadow:0 0 0 3px #f4ab62}
      #list [aria-pressed=true]:after{content:'✓';position:absolute;right:7px;top:7px;color:#122f34;
        background:#f4b975;border-radius:50%;width:26px;line-height:26px;text-align:center}
      dialog{width:min(530px,96%);border:0;border-radius:18px;padding:14px;background:#193b40;color:inherit}
      dialog::backdrop{background:#061d21c9}
      dialog>button{display:block;margin:0 0 12px auto}
            form{border-radius:10px;background:var(--paper);color:var(--ink);padding:22px}
      .top,footer{display:flex;align-items:center;gap:12px;justify-content:space-between;flex-wrap:wrap}
      form.airmail{background:linear-gradient(#fbefd5,#f4e6c9) padding-box,repeating-linear-gradient(125deg,#b14736 0 12px,#fcf3dc 12px 20px,#2a5470 20px 32px,#fcf3dc 32px 40px) border-box;border:6px solid transparent;padding:16px}
      form.midnight{background:linear-gradient(120deg,#23475a,#131d38);color:#ffedc6}
      form.midnight small,form.midnight #receipt,form.midnight textarea::placeholder{color:#efce95}
      form.midnight textarea{font-style:italic}form select{color:#17373b;margin-bottom:10px}
      form small{color:var(--rust)}form h2{margin-top:4px}
      #stamp{width:62px;height:66px;object-fit:cover;border:4px dotted var(--paper);transform:rotate(6deg)}
      textarea{width:100%;resize:vertical;background:transparent;border:none;margin:12px 0;
        font:22px/1.4 Georgia,serif;min-height:70px;padding:4px}
      textarea::placeholder{color:#716854}
      footer{border-top:1px solid #bcae95;padding-top:14px;font-size:14px}
      select{padding:10px;background:#eadcc5}#send{background:var(--ink);color:var(--paper)}
      #receipt{margin-top:12px;color:var(--rust);font-weight:600;font-size:14px}
      #feedback:not(:empty){padding:14px 20px;background:#f6d2ad;color:#592d22}
      @media(max-height:740px){
        section{--gap:10px}
        nav{padding:5px 0}
        #list{grid-auto-rows:minmax(78px,1fr)}
        header{min-height:124px;gap:5px}
      }
      #pinRow,#marks,#archive,#library .entry{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
      #pinRow button{flex:1;padding:6px;min-height:36px;background:#17373b;color:inherit;border:1px solid #fff6}
      #pinRow [aria-pressed=true],#marks [aria-pressed=true],#favorites[aria-pressed=true]{background:#f4b975;color:#132f34}
      #finder{width:min(1020px,96%);padding:0 18px 18px}
      #finder>div:first-of-type{position:sticky;top:0;z-index:1;background:#193b40;padding:14px 0}
      #finder .top button{margin-left:auto}
      #finder input,#finder select{font:15px system-ui;border:0;border-radius:9px;padding:10px;color:#12353a;background:#fff4dc;min-width:0}
      #finder input{flex:1}
      #finder .tools{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 6px}
      #finder select{max-width:100%}
      #found{color:#e6c69e;font-size:14px}
      #plates{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(188px,100%),1fr));gap:12px}
      #plates button{display:flex;flex-direction:column;width:100%;max-width:360px;text-align:left;overflow:hidden;
        padding:0 0 10px;background:#0e2a2f;color:inherit;border-radius:10px;font:17px/1.2 Georgia,serif}
      #plates b{display:block;width:100%;aspect-ratio:16/9;background:#31525a center/cover}
      #plates span,#plates small{padding:0 10px}
      #plates small{margin:9px 0 5px;color:#fac588;font-size:10px}
      #plates [aria-pressed=true]{box-shadow:0 0 0 2px #fac588}
      #sail{background:#f4b975;margin-top:10px}
      @container(max-width:530px){
        #plates{grid-template-columns:1fr 1fr}
        #plates button{font-size:15px}
        #finder .tools>*{width:100%;flex:auto}
      }
      #library{width:min(600px,96%);padding:20px}
      #library h2{margin:0 0 12px}
      #library h3{font:23px Georgia,serif;margin:16px 0 10px}
      #library p{font-size:14px;color:#ceded7}
      #library button,#archive select{font-size:14px;padding:8px 12px}
      #library .entry{padding:9px 0;border-top:1px solid #fff3;font-size:14px}
      #library .entry span{flex:1;overflow-wrap:anywhere}
      #archive select{color:#17373b;max-width:100%}
      #sky{color:#f4d8a6;font-size:13px}
      @media(max-height:790px){
        #light input[type=range]{height:32px}
        header{gap:5px}
        #light span{font-size:12px}
      }
      #light{padding:var(--gap)}
      #light label{font:20px Georgia,serif}
      #light output,dialog output{font:14px system-ui;color:#f6c58f;margin-left:8px}
      input[type=range]{width:100%;min-width:0;accent-color:#f4ab62;margin:0;height:clamp(34px,4.7vh,52px)}
      #light div,#schedule div{display:flex;gap:8px;align-items:center}
      #light span,#wakeOptions span{display:block;margin-top:4px}
      #light #brightness{display:block}
      #light #effects{display:block;margin-top:6px}
      #effects label,#schedule label{font:14px system-ui;min-width:90px}
      #effects output,#schedule output{min-width:60px;text-align:right;margin:0}
      #light button{padding:8px 12px}
      #light #lighting{justify-content:space-between;flex-wrap:wrap;margin-top:10px}
      #schedule #wakeOptions{margin-top:15px;padding-top:15px;border-top:1px solid #fff4}
      #schedule #wakeOptions div{display:block}
      #clear{padding:8px 15px;margin-top:10px;background:#eadcc5}
      @container(max-width:1160px){#list{grid-template-columns:repeat(4,minmax(0,1fr))}}
      @container(max-width:890px){#list{grid-template-columns:repeat(3,minmax(0,1fr))}}
      @container(max-width:740px){
        section{display:block}nav{flex-wrap:wrap}h1{width:100%}nav button{flex:1;padding:6px}
        article{margin-top:14px}#list{grid-template-columns:1fr 1fr;grid-auto-rows:120px}
        form{padding:12px}#send{width:100%}#stamp{width:48px;height:52px}h2{font-size:22px}}
      </style>
      <section>
        <nav aria-label="Choose display"><h1>Afterglow</h1>
          <button id="living">Living room<span></span></button>
          <button id="family">Family room<span></span></button>
          <button id="compose">✉ House post</button>
        </nav>
        <div id="feedback" role="alert"></div>
        <aside>
        <header><small id="room"></small>
          <p id="status" aria-live="polite"></p><p id="title"></p>
          <button id="open">Launch on TV</button>
          <div id="playback">
            <button id="previous" aria-label="Previous artwork">←</button>
            <button id="pause">Pause</button>
            <button id="next" aria-label="Next artwork">→</button>
            <select id="interval" aria-label="Time per artwork">
              <option value="60">1 minute</option><option value="300">5 minutes</option>
              <option value="900">15 minutes</option><option value="1800">30 minutes</option>
              <option value="3600">1 hour</option><option value="10800">3 hours</option>
            </select>
          </div>
          <div id="pinRow" hidden><button id="keep">Keep on wall</button><button id="book">♡ Art book</button></div>
          </header>
          <div id="light" hidden>
            <div id="brightness">
            <label for="level">Art brightness</label><output for="level"></output>
            <div><input id="level" type="range" min="1" max="150" step="1">
              <button id="auto" aria-label="Automatic brightness">Auto</button></div>
            <span></span>
            </div>
            <div id="lighting"><button id="daily">Daily schedule</button><button id="lamp" aria-pressed="false">Picture light</button></div>
            <div id="effects" hidden>
              ${effects.map(([key,label])=>`<div><label for="${key}">${label}</label>
                <input type="range" min="0" max="200" id="${key}"><output for="${key}"></output></div>`).join('')}
              <span>Paint texture catches the light on selected paintings.</span>
            </div>
          </div>
        </aside>
        <article>
          <div id="mix"><h2>Collections</h2><button id="browse" hidden>Find art</button><button id="editMix">Shuffle</button>
          <div id="mixTools" hidden><button id="all">Select all</button><button id="playMix">Play shuffle</button></div>
          </div>
          <div id="mixHint" role="status" hidden></div>
          <div id="list"></div>
        </article>
        <dialog id="finder" aria-label="Find art">
          <div><div class="top"><h2>Find art</h2><button>Close</button></div>
            <div class="tools"><input aria-label="Search art" type="search" placeholder="Title, artist or collection">
              <select aria-label="Filter artwork" id="filter"></select></div>
            <div id="found" role="status"></div></div>
          <div id="plates"></div>
        </dialog>
        <dialog id="library" aria-label="Art book"><button>Close</button>
          <small id="bookRoom"></small><h2 id="bookTitle"></h2>
          <div id="marks">${Object.entries(ratings).map(([v,label])=>`<button data-mark="${v}">${label}</button>`).join('')}</div>
          <p>Love saves a favorite. More like this marks a direction for future additions. Choose one rating per work.</p>
          <button id="favorites">Play favorites</button>
          <h3>The monthly canvas</h3>
          <div id="archive"><select aria-label="Canvas edition" id="edition"></select><button id="hangMonth">Keep on wall</button></div>
          <p>This month gains new brushwork each day. Earlier months hang as finished paintings. Release to resume rotation.</p>
          <button id="sail" hidden></button>
          <p id="sailHint" hidden>A little boat marks today in this room’s painting. It stays in the finished edition.</p>
          <div id="sky"></div>
          <h3>My choices</h3><div id="choices"></div>
          <button id="export">Save shortlist</button>
        </dialog>
        <dialog id="post" aria-label="House post"><button>Close</button>
          <form><div class="top"><div><small>House post</small><h2 id="to"></h2></div><img id="stamp" alt=""></div>
            <textarea aria-label="Postcard message" rows="2" placeholder="Pancakes are ready…" maxlength="120"></textarea>
            <label>Stationery <select id="paper" aria-label="Stationery"><option value="classic">House post</option><option value="airmail">Air mail</option><option value="midnight">Night letter</option></select></label>
            <footer><span id="counter">0 / 120</span>
              <select id="ttl" aria-label="Postcard lifetime"><option value="45">45 seconds</option><option value="120">2 minutes</option><option value="300">5 minutes</option></select>
              <button id="send">Send postcard</button></footer>
            <div id="receipt" role="status"></div><button id="clear" type="button">Take down postcard</button>
          </form>
        </dialog>
        <dialog id="schedule" aria-label="Daily schedule"><button>Close</button>
            <h2>Daily schedule</h2>
            <main>
              ${periods.map(([key,time])=>`<div><label for="${key}">${time}</label>
                <input type="range" min="1" max="150" id="${key}"><output for="${key}"></output></div>`).join('')}
              <button id="defaults">Restore defaults</button>
            </main>
            <p id="noLevels" hidden>Brightness settings unavailable.</p>

          <div id="wakeOptions" hidden>
            <div>Daylight resume<span>Once a day, 9 am–8 pm, when someone’s home. After an hour off from art, wake the TV and let it resume.</span></div>
            <button id="resume" aria-label="Daylight resume"></button>
          </div>
        </dialog>
      </section>`;
    const q=this.el;
    q('#export').onclick=()=>{
      const picks=this.frame.preferences.map(({title,collection,rating})=>({title,collection,rating}));
      const link=document.createElement('a');
      link.href=URL.createObjectURL(new Blob([JSON.stringify(picks,null,2)],{type:'application/json'}));
      link.download='afterglow-'+this.room+'.json';
      link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
    };
    q('#finder input').oninput=q('#filter').onchange=()=>this.findArt();
    q('#sail').onclick=()=>{
      const {item,today,sails}=this.frame;
      this.curate({action:'sail',date:today,item,value:!sails.includes(Number(today.slice(-2)))});
    };
    q('#keep').onclick=()=>this.curate({action:'keep',value:!this.frame.kept,item:this.frame.item});
    q('#favorites').onclick=()=>this.curate({action:'favorites',value:!this.frame.favorites});
    q('#hangMonth').onclick=()=>this.curate({action:'canvas',month:q('#edition').value});
    q('#marks').onclick=e=>{
      const value=e.target.dataset.mark,item=this.bookItem;
      if(!value||item!==this.frame?.item)return;
      if(value==='hide'&&!window.confirm('Skip this work in this room? You can restore it in My choices.'))return;
      this.curate({action:'rate',value,item});
    };
    for(const [trigger,id] of [['compose','post'],['daily','schedule'],['book','library'],['browse','finder']]){
      const modal=q('#'+id);
      const feedback=q('#feedback');
      q('#'+trigger).onclick=()=>{
        feedback.textContent='';
        modal.append(feedback);
        if(id==='library'){
          this.bookItem=this.frame?.item;
          const now=new Date();
          q('#edition').replaceChildren(new Option('This month · evolving',''));
          for(let i=1;i<=24;i++){
            const m=new Date(now.getFullYear(),now.getMonth()-i,1);
            const key=m.getFullYear()+'-'+String(m.getMonth()+1).padStart(2,'0');
            q('#edition').add(new Option(m.toLocaleDateString(undefined,{month:'long',year:'numeric'}),key));
          }
          q('#edition').value=this.frame?.edition?.slice(0,7)||'';
          this.render();
        }
        modal.showModal();
        if(id==='finder')this.openFinder();
      };
      modal.onclose=()=>q('nav').after(feedback);
      modal.querySelector('button').onclick=()=>modal.close();
    }
    for(const id of Object.keys(this.rooms)){
      q('#'+id).onclick=()=>{
        if(this.busy||id===this.room) return;
        this.drafts[this.room]={message:q('textarea').value,ttl:q('#ttl').value,paper:q('#paper').value};
        this.mixDraft=null;
        this.room=id;
        q('textarea').value=this.drafts[id]?.message||'';
        q('#paper').value=this.drafts[id]?.paper||'classic';
        q('#ttl').value=this.drafts[id]?.ttl||'45';
        q('#feedback').textContent='';
        this.render();
      };
    }
    q('#editMix').onclick=()=>{
      this.mixDraft=this.mixDraft?null:new Set(this.mix.length?this.mix:[this.currentCollection]);
      this.render();
    };
    q('#all').onclick=()=>{
      this.mixDraft=new Set(this.mixDraft.size===this.names.length?[]:this.names);
      this.render();
    };
    q('#playMix').onclick=()=>this.run('shuffle',{collections:[...this.mixDraft]});
    for (const operation of ['previous','next','clear'])
      q('#'+operation).onclick=()=>this.run('playback',{operation});
    q('#pause').onclick=()=>this.run('playback',{operation:this.paused?'resume':'pause'});
    q('#interval').onchange=()=>this.run('playback',{operation:'interval',seconds:Number(q('#interval').value)});
    for(const [key] of [...periods,...effects]){
      const range=q('#'+key);
      range.oninput=()=>{
        this.adjusting=key;
        range.nextElementSibling.textContent=lightLabel(key,range.value);
      };
      range.onchange=()=>{
        this.adjusting=null;
        this.run('brightness',{setting:key,level:Number(range.value)});
      };
      range.onpointercancel=range.onblur=()=>{this.adjusting=null;this.render();};
    }
    q('#defaults').onclick=()=>{
      if(window.confirm('Restore 75%, 90%, 55% and 30% and turn Auto on for this room?'))
        this.run('brightness',{setting:'defaults',level:'auto'});
    };
    q('#lamp').onclick=()=>this.run('brightness',{setting:'lamp',level:this.lamp?'off':'on'});
    const slider=q('#level');
    slider.oninput=()=>{
      this.dragging=true;
      q('output').textContent=slider.value+'%';
    };
    slider.onchange=()=>{
      this.dragging=false;
      this.run('brightness',{level:Number(slider.value)});
    };
    slider.onblur=slider.onpointercancel=()=>{this.dragging=false;this.render();};
    q('#auto').onclick=()=>this.run('brightness',{level:'auto'});
    q('#resume').onclick=async()=>{
      if(this.room!=='living') return;
      const enable=this.ha.states['input_boolean.afterglow_auto_resume']?.state==='off';
      if(enable&&!window.confirm('Allow a daily wake after switching off from art? The TV may resume a different screen. Afterglow will never change the input automatically.')) return;
      try {
        await this.ha.callService('input_boolean',enable?'turn_on':'turn_off',{entity_id:'input_boolean.afterglow_auto_resume'});
      } catch {q('#feedback').textContent='Could not update daylight resume.';}
    };
    q('#open').onclick=()=>{
      if(this.wake) {
        if(window.confirm('Turn on the living room TV and open Afterglow? This may replace the screen it resumes.'))
          this.run('wake',{});
        return;
      }
      if (window.confirm('Switch the '+this.rooms[this.room].name.toLowerCase()+' TV away from its current screen and open Afterglow?'))
        this.run('launch',{});
    };
    q('#paper').onchange=()=>this.render();
    q('textarea').oninput=()=>this.render();
    q('form').onsubmit=event=>{
      event.preventDefault();
      if(q('#send').disabled) return;
      if(this.pending && !window.confirm('Replace the postcard currently on the TV?')) return;
      this.run('postcard',{paper:q('#paper').value,message:q('textarea').value.trim(),seconds:Number(q('#ttl').value)});
    };
  }
  set hass(hass) {this.ha=hass;this.render();}
  connectedCallback(){
    this.lightTimer=setInterval(()=>this.refreshLight(),10000);
    if(this.ha) this.refreshLight();
  }
  disconnectedCallback(){clearInterval(this.lightTimer);}
  // HA can retain a previous REST sensor's attribute list until a Core restart.
  // Read through HA itself while that sensor lacks the new fields.
  async refreshLight(force=false){
    const room=this.room;
    if((this.busy==='curate'&&!force)||!this.ha||!room||document.hidden||!this.isConnected) return;
    const sensor=this.ha.states['sensor.afterglow_brightness_'+room];
    if(!sensor) return;
    if(!force&&this.reading===room) return;
    const ticket=++this.lightTicket;
    this.reading=room;
    try {
      const {response}=await this.ha.callWS({type:'call_service',domain:'rest_command',
        service:'afterglow_status',service_data:{room},return_response:true});
      if(ticket!==this.lightTicket) return;
      if(response?.status===200&&response.content?.levels){
        this.lightCache[room]=response.content;
      } else delete this.lightCache[room];
    } catch {if(ticket===this.lightTicket) delete this.lightCache[room];}
    finally {
      if(ticket===this.lightTicket){
        this.reading=null;
        if(this.room===room&&this.isConnected) this.render();
      }
    }
  }
  async openFinder(){
    const q=this.el,room=this.room,ticket=this.searchTicket=(this.searchTicket||0)+1;
    this.catalog=[];
    q('#finder input').value='';
    q('#filter').replaceChildren(new Option('All collections',''),new Option('♥ Favorites','love'),
      ...this.names.map(n=>new Option(n,'group:'+n)));
    q('#found').textContent='Opening the gallery…';
    q('#plates').replaceChildren();
    q('#finder').scrollTop=0;
    try{
      const {response}=await this.ha.callWS({type:'call_service',domain:'rest_command',service:'afterglow',
        service_data:{room,command:{action:'catalog'}},return_response:true});
      if(ticket!==this.searchTicket||room!==this.room||!q('#finder').open)return;
      if(response?.status!==200||!Array.isArray(response.content?.works))throw Error();
      // Older Yellow installations serve some museum albums from the user
      // directory. Match only titles in the public index, never request a
      // personal image or publish a new thumbnail from the bridge.
      if(response.content.works.some(w=>!w.public) && !this.publicTitles){
        try{
          const file=await fetch('/local/afterglow/folio-index.json');
          if(file.ok)this.publicTitles=await file.json();
        }catch{ /* Title-only entries still work offline. */ }
      }
      if(ticket!==this.searchTicket||room!==this.room||!q('#finder').open)return;
      this.catalog=response.content.works;
      this.findArt();
    }catch{if(ticket===this.searchTicket)q('#found').textContent='Could not load the gallery. Close and try again.'}
  }
  findArt(){
    const q=this.el,filter=q('#filter').value;
    const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    const words=fold(q('#finder input').value).trim().split(/\s+/);
    const works=this.catalog.filter(w=>w.rating!=='hide'&&(!filter||
      (filter==='love'?w.rating==='love':filter==='group:'+w.collection))&&
      words.every(word=>fold(w.title+' '+w.collection).includes(word)));
    q('#found').textContent=works.length?works.length+' available · Choose a work to keep it in the '+this.rooms[this.room].name.toLowerCase()+'.':'No matches. Hidden works can be restored in Art book.';
    q('#plates').replaceChildren(...works.map(w=>{
      const b=document.createElement('button'),plate=document.createElement('b');
      const label=document.createElement('span'),group=document.createElement('small');
      const cover=covers.get(w.collection);
      const titles=this.publicTitles?.[cover];
      const matched=Array.isArray(titles)&&titles.length===w.count&&titles[w.index]===w.title.normalize('NFC');
      if((w.public||matched)&&cover){
        plate.style.backgroundImage='url(/local/afterglow/folio-'+cover+'.jpg)';
        plate.style.backgroundSize='100% '+w.count*100+'%';
        plate.style.backgroundPosition='center '+100*w.index/Math.max(1,w.count-1)+'%';
      }
      label.textContent=w.title;
      group.textContent=(w.rating==='love'?'♥ ':'')+w.collection;
      b.setAttribute('aria-pressed',String(w.item===this.frame?.item));
      b.append(plate,group,label);
      b.onclick=()=>this.curate({action:'hang',item:w.item});
      return b;
    }));
    q('#finder').scrollTop=0;
  }
  async curate(command){
    if(this.busy)return;
    const room=this.room,q=this.el;
    this.busy='curate';
    q('#feedback').textContent='';
    this.render();
    try{
      ++this.lightTicket;
      this.reading=null;
      const {response}=await this.ha.callWS({type:'call_service',domain:'rest_command',
        service:'afterglow',service_data:{room,command},return_response:true});
      if(response?.status!==200 || !response.content?.item)throw Error();
      this.lightCache[room]=response.content;
      this.bookItem=response.content.item;
      if(['canvas','favorites','hang'].includes(command.action)){
        this.mixDraft=null;
        q('#library').close();
        q('#finder').close();
      }
    }catch{
      q('#feedback').textContent='Could not apply this choice. Check the current work and hidden works.';
      await this.refreshLight(true);
    }finally{this.busy=null;this.render()}
  }
  renderBook(frame,visible){
    const q=this.el;
    this.frame=frame;
    q('#browse').hidden=!frame?.item;
    q('#browse').disabled=!!this.busy;
    const liveMonth=frame?.today&&!frame.edition&&Array.isArray(frame.sails);
    q('#sail').hidden=q('#sailHint').hidden=!liveMonth;
    q('#sail').disabled=!!this.busy;
    if(liveMonth)q('#sail').textContent=frame.sails.includes(Number(frame.today.slice(-2)))?'Take back today’s sail':'Mark today with a sail';
    q('#pinRow').hidden=!frame?.item;
    q('#keep').disabled=!!this.busy||!visible||!frame?.item;
    q('#keep').textContent=frame?.kept?'Release':'Keep on wall';
    q('#keep').setAttribute('aria-pressed',String(!!frame?.kept));
    q('#book').disabled=!!this.busy;
    q('#book').textContent=frame?.rating==='love'?'♥ Art book':'♡ Art book';
    q('#bookRoom').textContent=this.rooms[this.room].name;
    const stale=this.bookItem!==frame?.item;
    q('#bookTitle').textContent=stale?'The wall changed. Reopen to rate.':frame?.label||frame?.collection||'Art book';
    for(const b of q('#marks').children){
      b.disabled=!!this.busy||!visible||stale||!frame?.item;
      b.setAttribute('aria-pressed',String(b.dataset.mark===frame?.rating&&frame.rating!=='normal'));
    }
    q('#favorites').textContent=frame?.favorites?'Stop favorites':'Play favorites';
    q('#favorites').disabled=!!this.busy||!frame?.loved;
    q('#favorites').setAttribute('aria-pressed',String(!!frame?.favorites));
    q('#hangMonth').disabled=!!this.busy||!frame?.item;
    q('#sky').textContent=frame?.weather?'Painted hours · Local sky · '+frame.weather.condition:'Painted hours · Seasonal sky';
    const entries=frame?.preferences||[],key=JSON.stringify([this.room,entries,!!this.busy]);
    if(this.bookKey===key)return;
    this.bookKey=key;
    q('#choices').replaceChildren(...entries.map(entry=>{
      const row=document.createElement('div'),text=document.createElement('span'),button=document.createElement('button');
      row.className='entry';
      text.textContent=ratings[entry.rating]+' · '+entry.title;
      button.textContent='Undo';button.disabled=!!this.busy;
      button.onclick=()=>this.curate({action:'restore',item:entry.item});
      row.append(text,button);return row;
    }));
    q('#export').hidden=!entries.length;
    if(!entries.length)q('#choices').textContent='No ratings in this room yet.';
  }
  async run(action,data) {
    if(this.busy) return;
    const q=this.el;
    this.busy=action;
    q('#feedback').textContent='';
    this.render();
    try {
      // A stopped HA script can resolve successfully with an empty response.
      // Only clear a draft after an explicit receipt for this room.
      const {response}=await this.ha.callWS({
        type:'call_service',domain:'script',service:'afterglow_'+action,
        service_data:{...data,room:this.room},return_response:true
      });
      if(action==='wake' && response?.room===this.room && response.accepted===false){
        q('#feedback').textContent=response.reason==='other_app'
          ? 'The TV turned on but another app may be open. Check the screen, then choose Launch on TV to switch.'
          : 'The TV turned on. Afterglow left the current input alone. Check the screen before switching.';
        return;
      }
      if(!response?.accepted || response.room!==this.room) throw Error('Unconfirmed action');
      if(action==='postcard') q('textarea').value='';
      if(action==='shuffle'||action==='collection'){
        this.mixDraft=null;
        if(this.lightCache[this.room]) this.lightCache[this.room].shuffle=data.collections||[];
      }
      if(action==='shuffle'||action==='collection'||action==='playback'||
         (action==='brightness'&&!this.ha.states['sensor.afterglow_brightness_'+this.room]?.attributes.levels))
        await this.refreshLight(true);
    } catch(error) {
      q('#feedback').textContent=action==='wake'
        ? 'Could not confirm art. Check the TV before launching again.'
        : action==='launch'
        ? 'Launch was not confirmed. Check the TV or open Afterglow from Apps.'
        : 'Could not confirm that change. Check the display before trying again.';
    } finally {this.busy=null;this.render();}
  }
  render(){
    if(!this.ha || !this.el) return;
    const q=this.el, states=this.ha.states;
    const room=this.rooms[this.room];
    for(const [id,r] of Object.entries(this.rooms)){
      const tab=q('#'+id), active=states['sensor.afterglow_'+id]?.state;
      tab.setAttribute('aria-pressed',String(id===this.room));
      tab.disabled=!!this.busy;
      tab.querySelector('span').textContent=!r.tv?'Setup pending':active==='visible'?'On display':
        active==='idle'?(states[r.tv]?.state==='off'?'TV off':'Idle'):'Unavailable';
    }
    q('#to').textContent='To the '+room.name.toLowerCase();
    const frame=this.lightCache[this.room];
    const live=states['sensor.afterglow_'+this.room], gallery=states['sensor.afterglow_gallery'];
    const a=live?.attributes||{}, g=gallery?.attributes||{}, tv=states[room.tv]?.state;
    const ready=['visible','idle'].includes(live?.state), visible=!!room.tv&&live?.state==='visible';
    this.renderBook(frame,visible);
    const lighting=states['sensor.afterglow_brightness_'+this.room];
    const level=Number(lighting?.state), auto=lighting?.attributes.light==='auto';
    const resume=states['input_boolean.afterglow_auto_resume']?.state;
    const canResume=this.room==='living'&&['on','off'].includes(resume);
    q('#light').hidden=!lighting&&!canResume;
    q('#brightness').hidden=!lighting;
    const valid=ready&&level>=1&&level<=150;
    q('#auto').disabled=!!this.busy||!valid||auto;
    q('#auto').setAttribute('aria-pressed',String(auto));
    q('#level').disabled=!!this.busy||!valid;
    if(!this.dragging&&this.busy!=='brightness'){
      q('#level').value=String(Math.round(level));
      q('output').textContent=valid?Math.round(level)+'%':'Unavailable';
    }
    if(this.lightRoom!==this.room && lighting){
      this.lightRoom=this.room;
      this.refreshLight();
    }
    const fields=lighting?.attributes.levels?lighting.attributes:this.lightCache[this.room];
    const levels=fields?.levels;
    this.lamp=fields?.lamp===true;
    q('#lighting').hidden=!levels&&!canResume;
    q('#lamp').hidden=!levels;
    q('#schedule main').hidden=!levels;
    q('#noLevels').hidden=!!levels;
    q('#effects').hidden=levels?.texture==null;
    q('#effects span').textContent=!this.lamp?'Turn on Picture light to adjust the lamp and texture.':!visible?'Paint texture is available on selected paintings.':
      !levels?.texture?'Texture is off.':fields?.texture>0?'Catching light on this painting.':'Picture light on · Relief appears on selected paintings.';
    q('#lamp').setAttribute('aria-pressed',String(this.lamp));
    q('#lamp').textContent='Picture light · '+(this.lamp?'On':'Off');
    q('#defaults').disabled=q('#lamp').disabled=!!this.busy||!valid;
    if(levels) for(const [key] of [...periods,...effects]){
      const range=q('#'+key);
      range.parentElement.hidden=levels[key]==null;
      range.disabled=!!this.busy||!valid||(!this.lamp&&effects.some(([id])=>id===key));
      if(this.adjusting!==key&&this.busy!=='brightness'){
        range.value=String(levels[key]);
        range.nextElementSibling.textContent=lightLabel(key,levels[key]);
      }
    }
    q('#light span').textContent=auto?'Auto · Fades over 15 minutes at each change.':'Manual · Choose Auto to follow the daily schedule.';
    q('#wakeOptions').hidden=!canResume;
    q('#resume').textContent=resume==='on'?'On':'Off';
    q('#resume').setAttribute('aria-pressed',String(resume==='on'));
    const canLaunch=['on','playing','paused','idle'].includes(tv);
    const title=frame?.item?frame.collection:a.collection||'';
    const minute=frame?.living_minute;
    const clock=Number.isInteger(minute)&&visible&&frame.collection===title
      ? ' · Drawn '+[Math.floor(minute/60),minute%60].map(n=>String(n).padStart(2,'0')).join(':'):'';
    q('#room').textContent=room.name+' · '+room.model+clock;
    q('header').style.setProperty('--cover','url('+image(title)+')');
    q('#compose').hidden=!room.tv;
    const names=Array.isArray(g.collections)?g.collections:[];
    this.wake=this.room==='living'&&tv==='off'&&states['script.afterglow_wake']?.state==='off'
      &&states[room.tv.replace('media_player.', 'remote.')]?.state==='off';
    const waking=this.busy==='wake'||states['script.afterglow_wake']?.state==='on';
    const launch=waking||this.busy==='launch'||states['script.afterglow_launch']?.state==='on';
    q('#status').textContent=!ready?'Bridge unavailable':!room.tv?'Choose a first collection for when the TV arrives.':visible?title:
      tv==='off'?'TV off':canLaunch?'Ready to hang · '+title:'TV unavailable';
    q('#open').hidden=visible||!room.tv;
    q('#playback').hidden=!visible;
    this.paused=a.paused===true;
    q('#pause').textContent=this.paused?'Resume':'Pause';
    q('#interval').value=String(a.interval);
    for(const b of q('#playback').children) b.disabled=!!this.busy||!visible;
    q('#title').textContent=visible&&this.room==='living'&&gallery?.state===title&&g.count
      ? [g.label,(g.index+1)+' of '+g.count].filter(Boolean).join(' · '):'';
    q('#open').disabled=!!this.busy||launch||!ready||(!canLaunch&&!this.wake)||visible;
    q('#open').textContent=waking?'Turning on…':this.wake?'Turn on & open Afterglow':launch?'Opening…':visible?'On display':'Launch on TV';
    if(visible&&frame?.item&&frame.count)q('#title').textContent=[frame.label,(frame.index+1)+' of '+frame.count].filter(Boolean).join(' · ');
    if(visible&&frame?.edition)q('#title').textContent='The monthly canvas · '+frame.edition.slice(0,7);
    const mix=this.lightCache[this.room]?.shuffle;
    const available=Array.isArray(mix)&&names.length>=2;
    this.names=names;
    this.currentCollection=title;
    this.mix=available?mix:[];
    const selection=this.mixDraft;
    if(selection&&names.length) for(const name of selection) if(!names.includes(name)) selection.delete(name);
    const editing=!!selection, mixing=this.mix.length>1;
    q('#editMix').hidden=!available&&!editing;
    q('#editMix').disabled=!!this.busy||(!editing&&!ready);
    q('#editMix').textContent=editing?'Cancel':mixing?'Edit shuffle':'Shuffle';
    q('#mixHint').hidden=!editing&&!mixing;
    q('#mixHint').textContent=editing?selection.size+' selected · Choose at least two. Each artwork plays once before repeats.':
      'Shuffling '+this.mix.length+' collections · Tap a cover to play just that collection.';
    q('#mixTools').hidden=!editing;
    q('#all').textContent=selection?.size===names.length?'Clear all':'Select all';
    q('#all').disabled=!!this.busy;
    q('#playMix').disabled=!!this.busy||!ready||!available||!editing||selection.size<2;
    if(JSON.stringify(names)!==this.listKey){
      this.listKey=JSON.stringify(names);
      q('#list').replaceChildren(...names.map(name=>{
        const b=document.createElement('button'),img=document.createElement('img'),label=document.createElement('span');
        img.src=image(name);img.alt='';label.textContent=name;b.setAttribute('aria-label',name);
        b.append(img,label);
        b.onclick=()=>{
          if(!this.mixDraft) return this.run('collection',{collection:name});
          if(!this.mixDraft.delete(name)) this.mixDraft.add(name);
          this.render();
        };
        return b;
      }));
      if(!names.length) q('#list').textContent='Waiting for the gallery…';
    }
    Array.from(q('#list').children).forEach((b,i)=>{
      const selected=editing?selection.has(names[i]):mixing?this.mix.includes(names[i]):title===names[i];
      b.setAttribute('aria-pressed',String(selected));
      b.disabled=!!this.busy||!ready||['unknown','unavailable'].includes(gallery?.state);
    });
    if(q('#stamp').getAttribute('src')!==image(title)) q('#stamp').src=image(title);
    q('form').hidden=!room.tv;
    q('form').className=q('#paper').value;
    q('#paper').disabled=this.busy==='postcard';
    const draft=q('textarea');
    draft.disabled=this.busy==='postcard';
    q('#counter').textContent=draft.value.length+' / 120';
    q('#send').disabled=!!this.busy||!visible||!draft.value.trim();
    this.pending=!!a.pending;
    q('#clear').hidden=!this.pending;
    q('#clear').disabled=!!this.busy;
    q('#send').textContent=this.busy==='postcard'?'Sending…':this.pending?'Replace postcard':'Send postcard';
    const last=a.last_postcard;
    q('#receipt').textContent=!visible?'Open Afterglow on the TV to send a postcard.':
      !last?'':last===a.acknowledged?'Postmarked · OK pressed on the TV':
      last===a.pending?(a.last_shown===last?'On the TV · Waiting for OK':'Sent · Waiting for the TV'):
      'Last postcard closed without confirmation';
  }
  getCardSize(){return 12;}
}
if(!customElements.get('afterglow-card')) customElements.define('afterglow-card',AfterglowCard);
