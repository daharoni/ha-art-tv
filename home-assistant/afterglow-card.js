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
  ['Color and form', 'hills']]);
const periods=[['morning','7 am'],['day','10 am'],['evening','6 pm'],['night','10 pm']];
const effects=[['glow','Picture light'],['texture','Paint texture']];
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
        font:16px/1.4 system-ui,sans-serif;max-width:1080px;margin:auto;padding:clamp(10px,2vw,26px)}
      *{box-sizing:border-box} [hidden]{display:none!important}
      section{background:#122f34;border-radius:24px;overflow:hidden;box-shadow:0 10px 36px #0002}
      header{background:linear-gradient(90deg,#102a30ef,transparent 82%),url(/local/afterglow/coast.jpg) 50% 56%/cover;
        padding:clamp(22px,4vw,46px);min-height:245px}
      small{font:bold 12px/1.3 system-ui;letter-spacing:2px;text-transform:uppercase}
      h1,h2{font:normal 28px/1.1 Georgia,serif;margin:0}h1{font-size:clamp(44px,6vw,72px);margin:8px 0}
      #status{margin:0 0 22px;text-shadow:0 1px 4px #000}
      button,select,textarea{font:inherit;color:inherit}button,select{cursor:pointer;border:0;border-radius:24px;
        padding:12px 20px;background:var(--paper);color:var(--ink);font-size:15px;font-weight:650}
      button:disabled{cursor:default;opacity:.65}button:not(:disabled):hover{filter:brightness(1.1)}
      :focus-visible{outline:3px solid #e9834f;outline-offset:3px}
      article{padding:clamp(18px,3vw,34px)}
      #list{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-top:18px}
      #list button{display:flex;flex-direction:column;align-items:stretch;text-align:left;font:17px/1.2 Georgia,serif;
        overflow:hidden;padding:0;border-radius:10px;position:relative;overflow-wrap:anywhere}
      #list img{width:100%;aspect-ratio:16/9;object-fit:cover}
      #list span{padding:11px}#list [aria-pressed=true]{box-shadow:0 0 0 3px #f4ab62}
      #list [aria-pressed=true]:after{content:'✓';position:absolute;right:7px;top:7px;
        background:var(--paper);border-radius:50%;width:26px;line-height:26px;text-align:center}
      form{margin-top:26px;border-radius:10px;background:var(--paper);color:var(--ink);padding:22px}
      .top,footer{display:flex;align-items:center;gap:12px;justify-content:space-between;flex-wrap:wrap}
      form small{color:var(--rust)}form h2{margin-top:4px}
      #stamp{width:62px;height:66px;object-fit:cover;border:4px dotted var(--paper);transform:rotate(6deg)}
      textarea{width:100%;resize:vertical;background:transparent;border:none;margin:12px 0;
        font:22px/1.4 Georgia,serif;min-height:70px;padding:4px}
      textarea::placeholder{color:#716854}
      footer{border-top:1px solid #bcae95;padding-top:14px;font-size:14px}
      select{padding:10px;background:#eadcc5}#send{background:var(--ink);color:var(--paper)}
      #receipt{margin-top:12px;color:var(--rust);font-weight:600;font-size:14px}
      #feedback:not(:empty){padding:14px 20px;background:#f6d2ad;color:#592d22}
      nav{display:flex;padding:8px;gap:6px;background:#0c2429}
      nav button{flex:1;text-align:left;background:transparent;color:#eddcc4;padding:10px 16px;border-radius:16px}
      nav span{display:block;font-size:12px;font-weight:450;margin-top:2px}
      nav [aria-pressed=true]{background:#275059;color:white;box-shadow:inset 0 -2px #f4ab62}
      #playback{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
      #playback button,#playback select{padding:10px 15px;min-height:42px}
      #playback select{background:#17373b;color:var(--paper);border:1px solid #ffffff80}
      #light{margin:0 0 24px;padding-bottom:18px;border-bottom:1px solid #ffffff26}
      #light label{font:22px Georgia,serif}
      #light output{font:16px system-ui;color:#f6c58f;margin-left:8px}
      #light input{width:100%;min-width:0;accent-color:#f4ab62;margin:0;height:38px}
      #light div{display:flex;gap:18px;align-items:center;margin-top:6px}
      #light span{display:block;color:#d0dcd7;font-size:13px}
      #light summary{cursor:pointer;padding:12px 0;color:#f6c58f}
      #light #effects{display:block;margin-top:14px}
      #light #effects label{font:15px system-ui;min-width:98px}
      #light #effects output{min-width:44px;text-align:right;margin:0}
      #light details label{font:15px system-ui;min-width:54px}
      #light details output{min-width:44px;text-align:right;margin:0}
      #light details button,#lamp{font-size:14px;padding:9px 16px}
      #light details{margin-right:auto}
      #light #lighting{align-items:baseline;flex-wrap:wrap;gap:6px}
      #lamp[aria-pressed=true]{background:#f4ab62}
      #light #lighting:has(details[open]) details{width:100%}
      #auto{padding:9px 18px}#auto[aria-pressed=true]{background:#f4ab62}
      #wakeOptions{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:18px 0 0;margin-top:26px;border-top:1px solid #ffffff26}
      #wakeOptions span{font-size:14px;display:block;color:#d0dcd7}
      #resume[aria-pressed=true]{background:#f4ab62}
      #clear{padding:8px 15px;margin-top:10px;background:#eadcc5}
      #title{font:18px Georgia,serif;overflow-wrap:anywhere;margin:0 0 14px;text-shadow:0 1px 5px #000}
      #title:empty{display:none}
      @media(max-width:820px){#list{grid-template-columns:repeat(3,minmax(0,1fr))}}
      @media(max-width:600px){#list{grid-template-columns:1fr 1fr}form{padding:16px}
        header{background-position:65% center}#send{width:100%}#stamp{width:48px;height:52px}h2{font-size:24px}}
      </style>
      <section>
        <nav aria-label="Choose display">
          <button id="living">Living room<span></span></button>
          <button id="family">Family room<span></span></button>
        </nav>
        <header><small id="room"></small><h1>Afterglow</h1>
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
          </div></header>
        <div id="feedback" role="alert"></div>
        <article>
          <div id="light" hidden>
            <label for="level">Art brightness</label><output for="level"></output>
            <div><input id="level" type="range" min="1" max="150" step="1">
              <button id="auto" aria-label="Automatic brightness">Auto</button></div>
            <span></span>
            <div id="lighting"><details><summary>Daily schedule</summary>
              ${periods.map(([key,time])=>`<div><label for="${key}">${time}</label>
                <input type="range" min="1" max="150" id="${key}"><output for="${key}"></output></div>`).join('')}
              <button id="defaults">Restore defaults</button>
            </details><button id="lamp" aria-pressed="false">Picture light</button></div>
            <div id="effects" hidden>
              ${effects.map(([key,label])=>`<div><label for="${key}">${label}</label>
                <input type="range" min="0" max="200" id="${key}"><output for="${key}"></output></div>`).join('')}
              <span>Paint texture catches the light on selected paintings.</span>
            </div>
          </div>
          <h2>Collections</h2><div id="list"></div>
          <form><div class="top"><div><small>House post</small><h2 id="to"></h2></div><img id="stamp" alt=""></div>
            <textarea aria-label="Postcard message" rows="2" placeholder="Pancakes are ready…" maxlength="120"></textarea>
            <footer><span id="counter">0 / 120</span>
              <select id="ttl" aria-label="Postcard lifetime"><option value="45">45 seconds</option><option value="120">2 minutes</option><option value="300">5 minutes</option></select>
              <button id="send">Send postcard</button></footer>
            <div id="receipt" role="status"></div><button id="clear" type="button">Take down postcard</button>
          </form>
          <div id="wakeOptions" hidden>
            <div>Daylight resume<span>Once a day, 9 am–8 pm, when someone’s home. After an hour off from art, wake the TV and let it resume.</span></div>
            <button id="resume" aria-label="Daylight resume"></button>
          </div>
        </article>
      </section>`;
    const q=this.el;
    for(const id of Object.keys(this.rooms)){
      q('#'+id).onclick=()=>{
        if(this.busy||id===this.room) return;
        this.drafts[this.room]={message:q('textarea').value,ttl:q('#ttl').value};
        this.room=id;
        q('textarea').value=this.drafts[id]?.message||'';
        q('#ttl').value=this.drafts[id]?.ttl||'45';
        q('#feedback').textContent='';
        this.render();
      };
    }
    for (const operation of ['previous','next','clear'])
      q('#'+operation).onclick=()=>this.run('playback',{operation});
    q('#pause').onclick=()=>this.run('playback',{operation:this.paused?'resume':'pause'});
    q('#interval').onchange=()=>this.run('playback',{operation:'interval',seconds:Number(q('#interval').value)});
    for(const [key] of [...periods,...effects]){
      const range=q('#'+key);
      range.oninput=()=>{
        this.adjusting=key;
        range.nextElementSibling.textContent=range.value+'%';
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
    q('textarea').oninput=()=>this.render();
    q('form').onsubmit=event=>{
      event.preventDefault();
      if(q('#send').disabled) return;
      if(this.pending && !window.confirm('Replace the postcard currently on the TV?')) return;
      this.run('postcard',{message:q('textarea').value.trim(),seconds:Number(q('#ttl').value)});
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
    if(!this.ha||!room||document.hidden||!this.isConnected) return;
    const sensor=this.ha.states['sensor.afterglow_brightness_'+room];
    if(!sensor||sensor.attributes.levels) return;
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
      if(!response?.accepted || response.room!==this.room) throw Error('Unconfirmed action');
      if(action==='postcard') q('textarea').value='';
      if(action==='brightness') await this.refreshLight(true);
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
    q('#room').textContent=room.name+' · '+room.model;
    const live=states['sensor.afterglow_'+this.room], gallery=states['sensor.afterglow_gallery'];
    const a=live?.attributes||{}, g=gallery?.attributes||{}, tv=states[room.tv]?.state;
    const ready=['visible','idle'].includes(live?.state), visible=!!room.tv&&live?.state==='visible';
    const lighting=states['sensor.afterglow_brightness_'+this.room];
    const level=Number(lighting?.state), auto=lighting?.attributes.light==='auto';
    q('#light').hidden=!lighting;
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
    q('#lighting').hidden=!levels;
    q('#effects').hidden=levels?.texture==null;
    q('#effects span').textContent=!this.lamp?'Turn on Picture light to adjust the lamp and texture.':!visible?'Paint texture is available on selected paintings.':
      !levels?.texture?'Texture is off.':fields?.texture>0?'Catching light on this painting.':'Picture light only · Texture stays off on smooth works and prints.';
    q('#lamp').setAttribute('aria-pressed',String(this.lamp));
    q('#lamp').textContent='Picture light · '+(this.lamp?'On':'Off');
    q('#defaults').disabled=q('#lamp').disabled=!!this.busy||!valid;
    if(levels) for(const [key] of [...periods,...effects]){
      const range=q('#'+key);
      range.disabled=!!this.busy||!valid||(!this.lamp&&['texture','glow'].includes(key));
      if(this.adjusting!==key&&this.busy!=='brightness'){
        range.value=String(levels[key]);
        range.nextElementSibling.textContent=levels[key]+'%';
      }
    }
    q('#light span').textContent=auto?'Auto · Fades over 15 minutes at each change.':'Manual · Choose Auto to follow the daily schedule.';
    const resume=states['input_boolean.afterglow_auto_resume']?.state;
    q('#wakeOptions').hidden=this.room!=='living'||!['on','off'].includes(resume);
    q('#resume').textContent=resume==='on'?'On':'Off';
    q('#resume').setAttribute('aria-pressed',String(resume==='on'));
    const canLaunch=['on','playing','paused','idle'].includes(tv);
    const title=a.collection||'';
    const names=Array.isArray(g.collections)?g.collections:[];
    this.wake=this.room==='living'&&tv==='off'&&states['script.afterglow_wake']?.state==='off'
      &&states[room.tv.replace('media_player.', 'remote.')]?.state==='off';
    const waking=this.busy==='wake'||states['script.afterglow_wake']?.state==='on';
    const launch=waking||this.busy==='launch'||states['script.afterglow_launch']?.state==='on';
    q('#status').textContent=!ready?'Bridge unavailable':!room.tv?'Choose a first collection for when the TV arrives.':visible?'On the wall · '+title:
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
    if(JSON.stringify(names)!==this.listKey){
      this.listKey=JSON.stringify(names);
      q('#list').replaceChildren(...names.map(name=>{
        const b=document.createElement('button'),img=document.createElement('img'),label=document.createElement('span');
        img.src=image(name);img.alt='';label.textContent=name;
        b.append(img,label);b.onclick=()=>this.run('collection',{collection:name});
        return b;
      }));
      if(!names.length) q('#list').textContent='Waiting for the gallery…';
    }
    Array.from(q('#list').children).forEach((b,i)=>{
      b.setAttribute('aria-pressed',String(title===names[i]));
      b.disabled=!!this.busy||!ready||['unknown','unavailable'].includes(gallery?.state);
    });
    if(q('#stamp').getAttribute('src')!==image(title)) q('#stamp').src=image(title);
    q('form').hidden=!room.tv;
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
