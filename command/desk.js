'use strict';
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const local=location.origin==='http://127.0.0.1:8765';
const api=location.origin;
const facts={running:'进行中',waiting:'等待中',idle:'静默',done:'本轮完成',unknown:'待核实',error:'异常',stale:'数据过期'};
const delivery={sending:'正在投递',queued:'已排队',sent:'等待回执',received:'已收到',progress:'已发进展',answered:'已回复',unconfirmed:'投递未确认',failed:'未发出'};
const paint=['#60dfbf','#ffb475','#aaa5fa','#71c2ff','#e697ce','#b0d879'];
const colors=new Map();
const idHue=id=>{if(!colors.has(id))colors.set(id,colors.size%paint.length);return colors.get(id)};
const running=a=>a.state==='running';
const active=a=>a.openTurn||['running','waiting','error'].includes(a.state);
const timestamp=ts=>ts?new Date(ts*1000).toLocaleTimeString('zh-CN',{hour12:false}):'—';
const stamp=ts=>ts?new Date(ts*1000).toLocaleString('zh-CN',{hour12:false,month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'—';
const age=ts=>{const t=Math.max(0,Math.floor(Date.now()/1000-ts));return !ts?'未采样':t<60?'刚刚':t<3600?Math.floor(t/60)+' 分钟前':Math.floor(t/3600)+' 小时前'};
const sum=(xs,f)=>xs.reduce((total,x)=>total+f(x),0);
const uniq=x=>[...new Set(x)];
const meter=(v,tone='')=>`<span class="meter ${tone}"><i style="width:${Math.max(0,Math.min(100,Number(v)||0))}%"></i></span>`;
const tag=s=>`<span class="tag ${s}">${facts[s]||'未知'}</span>`;
const mny=(x,u='¥')=>x==null?'未提供':u+Number(x).toLocaleString('zh-CN',{minimumFractionDigits:2,maximumFractionDigits:u==='$'&&Number(x)%0.01?4:2});
const title=(text,extra='')=>`<div class="row"><h2>${text}</h2>${extra}</div>`;
const hint=s=>`<p class="hint">${esc(s)}</p>`;
const detailLink=(hash,text)=>local?`<a href="/details#${hash}" class="link">${text} ›</a>`:
  `<button class="link" data-resource="${hash}">${text} ›</button>`;
let session='', d=null, disconnected=false,filter='active',picked=new Set(),cited=new Set(),meetingReady=false,busy=false;
let activeDialog='',timer=0,mode='',readSeq=0,sessionTimer,resourceOpen=false;
const guest=()=>!local&&!session;
const participant=id=>d.leads.find(a=>a.id===id);
const editable=a=>!guest()&&!disconnected&&a.writable;
function toast(text){
  $('#toast').textContent=text;$('#toast').hidden=false;
  clearTimeout(timer);timer=setTimeout(()=>$('#toast').hidden=true,3300);
}
function show(heading,html,kind=''){
  activeDialog=kind;$('#modalTitle').textContent=heading;
  $('#dialogContent').innerHTML=html+'<p id="feedback" role="alert"></p>';
  if(!$('#modal').open)$('#modal').showModal();
  $('#modal').scrollTop=0;
}
function closeModal(){$('#modal').close()}
$('#close').onclick=closeModal;
$('#modal').onclose=()=>{$('#dialogContent').replaceChildren();activeDialog=''};
function error(text){if($('#feedback'))$('#feedback').textContent=text;else toast(text)}
async function request(path,body){
  if(!local){
    const op=path==='/api/session'?'login':path.slice(5);
    const reply=await secureDesk.send(op,body,session);
    if(reply.status===401)resetAccess();
    if(reply.status>=400)throw Error(reply.data.error||'操作未成功');
    return reply.data;
  }
  const headers={};
  if(session)headers.Authorization='Bearer '+session;
  if(body){headers['Content-Type']='application/json';headers['X-Agent-HQ']='settings'}
  let r;
  try{r=await fetch(api+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,
       referrerPolicy:'no-referrer',credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(11000)})}
  catch{throw Error('本机服务暂时不可用，正在重新连接。')}
  const value=await r.json();
  if(!r.ok){
    if(r.status===401)resetAccess();
    throw Error(value.error||'请求未成功')
  }
  return value;
}
function resetAccess(){
  clearTimeout(sessionTimer);
  if(!local)secureDesk.clear();
  session='';picked.clear();cited.clear();meetingReady=false;mode='';readSeq++;
  $('#agenda').value=$('#agenda').defaultValue;$('#topic').value=$('#topic').defaultValue;
  if($('#modal').open)closeModal();
  if(!local){d=null;$('#team').replaceChildren();$('#resources').replaceChildren();$('#meetingPick').replaceChildren();$('#notice').hidden=true;$('.meetingForm').hidden=true;$('#tools').replaceChildren()}
  else if(d)d.posts=[];
  $('#rounds').replaceChildren();
  $('#latestRound').replaceChildren();$('#latestRound')._html='';$('#latestRound').hidden=true;
  $('#lock').textContent='解锁指挥';
}
async function refresh(){
  if(busy)return;
  const seq=++readSeq;busy=true;
  try{
    const next=await request(guest()?'/api/public':'/api/desk');
    if(seq!==readSeq)return;
    if(session&&!next.unlocked){resetAccess();toast('本次解锁已到期');return}
    d=next;disconnected=false;
  }catch(ex){
    disconnected=true;
    if(!d){$('#connection').textContent='正在重连';$('#resources').innerHTML=hint(ex.message);$('#team').innerHTML=hint('正在等待下次刷新')}
    if(!local&&guest()&&seq!==readSeq)setTimeout(renew,0);
  }finally{busy=false}
  render();
}
async function renew(){
  readSeq++;busy=false;
  await refresh();
}
function unlock(){
  show('进入指挥模式',`<p>解锁后可查看完整进展、账户额度和会议记录，向负责人提出要求或主持会议。</p>
    <form id="signIn"><label>指挥密码<input id="password" type="password" maxlength="128" required autocomplete="off" placeholder="输入你设置的指挥密码"></label>
    <p>任何设备均可登录。授权 30 分钟后失效，使用公共设备请及时锁定。</p>
    <div class="row"><button class="primary" type="submit">验证并解锁</button></div></form>`,'login');
  $('#password').focus();
  $('#signIn').onsubmit=async e=>{
    e.preventDefault();const button=e.submitter;button.disabled=true;
    const secret=$('#password').value;$('#password').value='';
    try{
      const result=await request('/api/session',{password:secret});
      if(activeDialog!=='login')return;
      session=result.session;closeModal();mode='';filter='active';
      clearTimeout(sessionTimer);
      sessionTimer=setTimeout(()=>{resetAccess();renew();toast('已自动锁定')},result.expiresIn*1000);
      if(!local)meetingReady=false;
      await renew();toast('已解锁指挥模式');
    }catch(ex){error(ex.message)}finally{button.disabled=false}
  };
}
$('#lock').onclick=async()=>{
  if(!session){unlock();return}
  const call=request('/api/logout',{}).catch(()=>null);
  resetAccess();await renew();await call;
};
function quotaLine(label,value,sub,ratio,tone=''){
  return `<div class="money"><div class="row"><b>${esc(label)}</b><strong class="${tone}">${esc(value)}</strong></div>
    ${ratio==null?'':meter(ratio,tone)}<small>${esc(sub)}</small></div>`
}
function renderResources(){
  if(guest()){
    const c=d.compute,live=!disconnected&&c.sample&&d.time-c.sample<35;
    return `<div class="deskTop"><h1>资源</h1><span class="tag ${live?'running':''}">${live?'实时汇总':'等待采样'}</span></div>
      <section class="block compute">${title('计算资源','<small>'+timestamp(c.sample)+'</small>')}
      <div class="figures"><div><b>${live?c.online:'—'}</b><small>在线节点</small></div><div><b>${live?c.cards:'—'}</b><small>GPU</small></div>
      <div><b class="mint">${d.leads.filter(a=>a.state==='running').length}</b><small>执行中</small></div></div>
      ${quotaLine('平均 GPU 负载',live&&c.load!=null?c.load+'%':'—','',live?c.load:null,'mint')}
      ${quotaLine('显存占用',live&&c.memory!=null?c.memory+'%':'—','',live?c.memory:null,'blue')}
      ${hint('设备、进程与卡号仅在解锁后可见。')}</section>
      <section class="block quotaBlock">${title('额度数据源')}
      ${[['llm','LLM-Center'],['apis','GPT API'],['codex','Codex']].map(([k,n])=>quotaLine(n,d.channels[k]&&!disconnected?'已同步':'等待同步','',null,d.channels[k]&&!disconnected?'mint':'')).join('')}
      ${hint('解锁后查看余额与重置时间。')}</section>
      <button class="outline wide" data-unlock>解锁指挥</button>`;
  }
  const healthy=!disconnected&&d.cloud.ts&&!d.cloud.error&&d.time-d.cloud.ts<65;
  const allowed=healthy?d.cloud.pools.filter(p=>p.authorized):[];
  const activeNodes=d.nodes.filter(n=>!disconnected&&n.status==='online'&&d.time-n.ts<35);
  const gpus=activeNodes.flatMap(n=>n.gpus);
  const free=sum(allowed,p=>p.free);
  const freeList=uniq(allowed.map(p=>p.gpu)).map(name=>({name,n:sum(allowed.filter(p=>p.gpu===name),p=>p.free)})).filter(x=>x.n);
  let data=`<div class="deskTop"><h1>资源</h1><small>${healthy?'更新于 '+timestamp(d.cloud.ts):'检查连接'}</small></div>
  <section class="block compute">${title('Cybertron 算力',detailLink('pools','资源池'))}
  <div class="figures"><div><b>${activeNodes.length}</b><small>在线节点</small></div><div><b>${gpus.length}</b><small>已采集 GPU</small></div>
    <div><b class="mint">${healthy?free:'—'}</b><small>授权池空闲</small></div></div>
  ${healthy?`<div class="row mini"><span>${freeList.map(x=>esc(x.name)+' × '+x.n).join('　')||'暂无空闲'}</span><span>${sum(allowed,p=>p.reclaim)} 张可尝试抢占</span></div>`:hint(d.cloud.error||'正在同步授权池')}
  <div class="units">${gpus.map(g=>`<i title="${esc(g.name)} #${g.index} · ${g.util??'—'}%" style="--util:${g.util??0}%"></i>`).join('')}</div>
  <div class="row mini"><span>显存 ${Math.round(sum(gpus,g=>g.used||0))} / ${Math.round(sum(gpus,g=>g.total||0))} GiB</span>${detailLink('home','逐卡明细')}</div>
  ${!healthy||!activeNodes.length&&d.inventory.ts?hint(d.inventory.reason):''}</section>`;
  const fresh=q=>q&&q.status==='ok'&&!disconnected&&d.time-q.ts<=130;
  const {llm,apis,codex}=d.quotas;
  data+=`<section class="block quotaBlock">${title('API 与账号额度',detailLink('api','模型目录'))}`;
  if(fresh(llm)){
    data+=quotaLine('LLM-Center 月剩余',mny(llm.remaining),'月上限 '+mny(llm.total)+'　已用 '+mny(llm.used),llm.total?100*llm.remaining/llm.total:null,'mint');
    if(llm.daily!=null)data+=quotaLine('今日已用',mny(llm.today),'提醒线 '+mny(llm.daily)+'，不影响月上限',llm.daily?llm.today/llm.daily*100:null,'amber');
  }else{
    data+=`<div class="money"><div class="row"><b>LLM-Center</b><button class="link" data-llm>${llm?.status==='login'?'授权查询 ›':'查看状态 ›'}</button></div>
      <small>${esc(llm?.detail||'等待额度更新')}</small></div>`;
  }
  if(fresh(codex)){
    for(const w of codex.windows){
      const period=w.minutes===10080?'周':w.minutes%60===0?(w.minutes/60)+' 小时':(w.minutes||'')+' 分钟';
      data+=quotaLine('Codex '+period+'剩余',w.remaining+'%',stamp(w.reset)+' 重置　'+(codex.plan||''),w.remaining,'violet');
    }
  }else data+=quotaLine('Codex','—',codex?.detail||'等待刷新');
  for(const e of d.endpoints.filter(x=>x.enabled)){
    const q=fresh(apis)?apis.entries[e.id]:null;
    if(q?.status==='ok'){
      const wallet=q.wallet!=null?' · 账户可用 '+mny(q.wallet,'$'):'';
      data+=quotaLine(e.name,q.unlimited?'密钥无限额':mny(q.remaining,'$'),
         (q.unlimited?'按账户扣费':'密钥上限 '+mny(q.total,'$'))+wallet,q.total&&!q.unlimited?100*q.remaining/q.total:null,'blue');
    }else data+=quotaLine(e.name,q?.status==='shared'?'共享预算':'—',q?.detail||'等待刷新');
  }
  const disabled=d.endpoints.filter(e=>!e.enabled);
  if([llm,apis,codex].some(q=>q?.stale))data+=hint('部分额度查询失败，暂时保留最近一次读数。');
  if(disabled.length)data+=hint(disabled.length+' 个未启用入口不参与额度计算');
  return data+'<small class="muted">每分钟查询一次。共享预算不重复相加。</small></section>';
}
function resourceStrip(){
  const offline=disconnected||d.time-d.agentTs>12;
  const online=d.nodes?.filter(n=>n.status==='online'&&d.time-n.ts<35)||[];
  const cards=guest()?d.compute.cards:sum(online,n=>n.gpus.length);
  const nodes=guest()?d.compute.online:online.length;
  const info=offline||!nodes?'等待实时采样':nodes+' 台在线　'+cards+' 张卡　'+d.leads.filter(running).length+' 项执行中';
  return `<button id="resourceStrip" aria-expanded="${resourceOpen}">
    <span><b>资源</b>　${esc(info)}</span><span class="link">${resourceOpen?'收起 ▴':'展开 ▾'}</span></button>`;
}


function related(a){
  return (a.links||[]).filter(l=>l.kind!=='visit'&&l.gpus.length&&d.nodes?.some(n=>n.id===l.host&&n.status==='online'&&!disconnected&&d.time-n.ts<35));
}
function resourceDetail(view){
  if(!session||!d||guest())return '';
  if(disconnected)return hint('数据源离线，请等待重新连接。');
  if(view==='home'){
    return d.nodes.map(n=>{
      const ok=n.status==='online'&&d.time-n.ts<35;
      return `<section class="entry"><b>${esc(n.id.split('-').at(-1))}　${ok?esc(n.gpus[0]?.name||'设备'):'未连接'}</b>
        ${ok?hint('CPU '+(n.cpu??'—')+'%　内存 '+(n.memUsed??'—')+' / '+(n.memTotal??'—')+' GiB　'+timestamp(n.ts)):''}
        ${ok?n.gpus.map(g=>`<div class="row mini"><span>GPU ${g.index}　${g.util??'—'}%</span><span>${g.used??'—'} / ${g.total??'—'} GiB</span><span>${g.temp??'—'} °C</span></div>${meter(g.util,'mint')}`).join(''):''}</section>`;
    }).join('')||hint('暂无在线设备');
  }
  if(view==='pools'){
    if(d.cloud.error||d.time-d.cloud.ts>65)return hint('资源池数据已过期');
    return hint('授权池优先使用 normal 或 high。只有确认所有授权池均无可用 GPU 后，才可在其他支持的池使用可被抢占模式。')+
      d.cloud.pools.filter(p=>p.authorized||p.free).map(p=>`<div class="entry"><div class="row"><b>${esc(p.name)}</b><small>${p.authorized?'已授权':'其他池'}</small></div>
        ${hint(p.cluster+' · '+p.gpu+'　空闲 '+p.free+' / '+p.capacity+(p.authorized?'　可尝试抢占 '+p.reclaim:''))}</div>`).join('');
  }
  return d.endpoints.map(e=>{
    const q=d.quotas.apis?.entries?.[e.id];
    const info=q?.status==='ok'&&d.time-d.quotas.apis.ts<130?(q.unlimited?'密钥无限额':'密钥剩余 '+mny(q.remaining,'$')+' · 上限 '+mny(q.total,'$')):q?.detail;
    return `<div class="entry"><div class="row"><b>${esc(e.name)}</b><small>${e.enabled?'已启用':'停用'}</small></div>
       ${hint(e.models+' 个允许的模型 · '+(info||'余额暂不可读'))}</div>`;
  }).join('')+hint('口令与 API Key 只允许在主机管理，远端不返回密钥。');
}
function personCard(a){
  const {plan}=a;
  const completed=plan.results.filter(r=>r.done).length;
  const links=related(a);
  const display=a.progress||a.action||'等待更新';
  const pct=completed/plan.results.length*100;
  const model=a.model?(a.source+' · '+a.model):a.source;
  return `<article class="person block" data-k="${esc(a.id)}" style="--hue:${paint[idHue(a.id)]}">
  <div class="identity">${robot(a)}<div><small class="domain">${esc(plan.area)}</small><h2>${esc(plan.title)}</h2></div>
    <div class="right">${tag(disconnected?'stale':a.state)}<small>${age(a.ts)}</small></div></div>
  <div class="update"><p>${a.phase?'<b class="mint">'+esc(a.phase)+'　</b>':''}${esc(display)}</p></div>
  ${!guest()?`<div class="hardware"><span>${esc(model||'模型待核实')}</span>
     <button data-inspect="${esc(a.id)}">${links.length?links.length+' 台关联 · '+sum(links,l=>l.gpus.length)+' 张卡':'任务详情'} ›</button></div>`:''}
  <div class="goal"><div class="row"><b>本轮目标</b><small>${plan.draft?'OKR 草案':completed+' / '+plan.results.length+' 项验收'}</small></div>
    <p>${esc(plan.objective)}</p>
    ${plan.draft?'':meter(pct,'mint')}
    <ul>${plan.results.map(r=>`<li class="${r.done?'checked':''}">${esc(r.text)}</li>`).join('')}</ul>
  </div>
  ${!guest()?`<div class="actions"><button class="text" data-plan="${esc(a.id)}">${session?'编辑 OKR':'查看 OKR'}</button>
    <button class="primary" data-chat="${esc(a.id)}">${a.writable?'给负责人提要求':'查看动态'} ›</button></div>`:''}
  </article>`;
}
function team(){
  const subset=d.leads.filter(active);
  const all=filter==='all'||!subset.length;
  const rows=(all?d.leads:subset).slice().sort((a,b)=>Number(active(b))-Number(active(a))||a.id.localeCompare(b.id));
  $('#tools').innerHTML=`<div class="switch"><button data-filter="active" aria-pressed="${!all}">未结束 ${subset.length}</button><button data-filter="all" aria-pressed="${all}">全部 ${d.leads.length}</button></div>`;
  const root=$('#team');
  // Keep stable cards and their animations in place between polls.
  const drawn=new Map([...root.children].map(n=>[n.dataset.k,n]));
  const tiles=rows.map(a=>{
    const node=drawn.get(a.id);
    const html=personCard(a);
    if(node&&node._view===html)return node;
    const t=document.createElement('template');t.innerHTML=html;
    const fresh=t.content.firstElementChild;fresh._view=html;
    const oldRobot=node?.querySelector('.bot'),next=fresh.querySelector('.bot');
    if(oldRobot&&oldRobot.getAttribute('class')===next.getAttribute('class'))next.replaceWith(oldRobot);
    return fresh;
  });
  if(tiles.length===0){root.innerHTML=hint('近 24 小时没有可见的主会话');return}
  tiles.forEach((node,i)=>{if(root.children[i]!==node)root.insertBefore(node,root.children[i]||null)});
  while(root.children.length>tiles.length)root.lastElementChild.remove();
}
function inspect(a){
  const rows=related(a);
  const contacts=(a.links||[]).filter(l=>l.kind==='visit').map(l=>l.host.split('-').at(-1));
  show(a.plan.title,`<p>${esc(a.progress||a.action)}</p>
    <div class="row"><b>${esc(a.source)}　${esc(a.model||'模型未知')}</b>${tag(a.state)}</div>
    <p>${esc(a.name)}　·　${stamp(a.ts)}</p>
    <h3>关联进程与 GPU</h3>
    ${rows.map(l=>`<div class="entry"><b>${esc(l.host.split('-').at(-1))}　${l.kind==='session'?'会话标记':'按项目或目录匹配'}</b>
    ${(l.groups||[]).map(g=>`<p>${esc(g.name)}　GPU ${esc(g.gpus.join(', '))}</p>`).join('')}
    <small>${esc(l.models.join(' · '))}</small></div>`).join('')||hint('没有匹配到当前 GPU 进程')}
    ${contacts.length?hint('仅访问过 '+contacts.join('、')):''}
    ${hint('项目或实验目录相同只能说明关联，不能证明进程归属。')}
    ${a.calls?.length?'<h3>指挥部 API 调用</h3>'+a.calls.map(c=>hint(c.gateway+' · '+c.model+' · '+stamp(c.stamp))).join(''):''}
    ${a.writable?`<button class="primary" data-chat="${esc(a.id)}">提出要求</button>`:''}`);
}
function edit(a){
  const p=a.plan;
  if(!session){
    show(p.title+' · OKR',`<h3>目标</h3><p>${esc(p.objective)}</p><h3>关键结果</h3>${p.results.map(r=>`<p>${r.done?'✓':'○'}　${esc(r.text)}</p>`).join('')}
      ${hint('草案用于明确交付条件。验收状态由你确认，不随会话结束自动完成。')}<button class="primary" data-unlock>解锁后编辑</button>`);return
  }
  show('编辑负责人 OKR',`<form id="goalForm"><label>任务名称<input required maxlength="90" name="title" value="${esc(p.title)}"></label>
    <label>本轮目标<textarea name="objective" maxlength="220" rows="2" required>${esc(p.objective)}</textarea></label>
    <h3>关键结果</h3><p>勾选已验收项。保存仅更新本机看板，不会向智能体发送指令。</p>
    ${p.results.map((r,i)=>`<label class="kr"><input type="checkbox" aria-label="验收第 ${i+1} 项" ${r.done?'checked':''}><textarea rows="2" required maxlength="220" aria-label="关键结果 ${i+1}">${esc(r.text)}</textarea></label>`).join('')}
    <button class="primary" type="submit">保存 OKR</button></form>`,'okr');
  $('#goalForm').onsubmit=async ev=>{
    ev.preventDefault();const f=ev.target,button=ev.submitter;
    button.disabled=true;
    try{
      const results=[...f.querySelectorAll('.kr')].map(el=>({text:el.querySelector('textarea').value,done:el.querySelector('input').checked}));
      await request('/api/okr',{owner:a.id,title:f.elements.title.value,objective:f.elements.objective.value,results});
      closeModal();await renew();toast('已保存 OKR');
    }catch(ex){error(ex.message)}finally{button.disabled=false}
  };
}
function postView(p,share){
  const a=participant(p.owner);
  return `<article class="post"><div class="row"><b>${esc(a?.plan.title||'历史负责人')}</b><small>${delivery[p.status]||'未知'}　${stamp(p.created)}</small></div>
    <p>${esc(p.topic||p.body)}</p>
    ${p.topic?`<details><summary>查看送出的内容</summary><p>${esc(p.body)}</p></details>`:''}
    ${p.reply?`<div class="answer">${esc(p.reply)}</div>`:''}
    ${p.status==='queued'?hint('已进入原会话队列，可能需要当前轮次结束或在 Codex 中手动推进。'):''}
    ${p.status==='unconfirmed'?hint('请在原会话核对投递情况，系统不会自动重发。'):''}
    ${share&&p.reply?`<label class="pick"><input type="checkbox" data-cite="${esc(p.id)}" ${cited.has(p.id)?'checked':''}>选入交叉讨论</label>`:''}</article>`;
}
function reportFields(text){
  const parts=text.split(/(?:^|\s+)(?:「|【)?(OKR|目前进展|遇到的问题|下一步计划)(?:」|】)?\s*[：:]?\s*/);
  if(parts.length!==9||parts[0].trim())return '<div class="answer">'+esc(text)+'</div>';
  return '<dl class="reportBody">'+[1,3,5,7].map(i=>`<dt>${esc(parts[i])}</dt><dd>${esc(parts[i+1])}</dd>`).join('')+'</dl>';
}
function reportRound(rows){
  const count=rows.filter(p=>p.status==='answered').length;
  return `<div class="row wrap"><h2>${esc(rows[0].topic)}</h2><strong class="mint">${count} / ${rows.length} 已回复</strong></div>
    ${meter(100*count/rows.length,'mint')}
    <div class="reportGrid">${rows.map(p=>{
      const a=participant(p.owner);
      const state=delivery[p.status]||'待确认';
      return `<article class="block report" style="--hue:${paint[idHue(p.owner)]}">
        <div class="row"><h3>${esc(a?.plan.title||'项目负责人')}</h3><small>${state}</small></div>
        ${p.reply?reportFields(p.reply):hint(p.status==='queued'?'等待原会话处理队列':p.status==='unconfirmed'?'请在原会话核对投递情况':'等待负责人提交本轮汇报')}
        ${p.reply?`<label class="pick"><input type="checkbox" data-cite="${esc(p.id)}" ${cited.has(p.id)?'checked':''}>选入交叉讨论</label>`:''}
      </article>`;
    }).join('')}</div>`;
}
function threadPosts(id){
  const posts=(d.posts||[]).filter(p=>p.owner===id).slice(0,8);
  return posts.map(p=>postView(p,false)).join('')||hint('尚未通过指挥部发送要求。');
}
function direct(a){
  if(!session){unlock();return}
  if(!a.writable){inspect(a);return}
  show(a.plan.title,`<div class="entry"><small>负责人最近进展</small><p>${esc(a.progress||a.action)}</p></div>
   <label>你的要求<textarea id="directive" maxlength="2400" rows="4" placeholder="写下目标、限制或你希望负责人核对的问题…"></textarea></label>
   <div class="row wrap"><button class="outline" id="pasteGoal">带上当前 OKR</button><button class="primary" id="prepare">预览要求</button></div>
   <h3>本机消息与回复</h3><div id="threadPosts">${threadPosts(a.id)}</div>`,'chat/'+a.id);
  $('#pasteGoal').onclick=()=>{$('#directive').value=('目标　'+a.plan.objective+'\n'+a.plan.results.map((r,i)=>'KR'+(i+1)+'　'+r.text).join('\n')+'\n'+$('#directive').value).slice(0,2400)};
  $('#prepare').onclick=()=>preview('direct',[a.id],'',$('#directive').value);
}
function preview(kind,ids,topic,body){
  if(!session){unlock();return}
  if(!ids.length){toast('请先选择参会负责人');return}
  if(!body.trim()||(!topic.trim()&&kind!=='direct')){toast('请填写本轮要求或议题');return}
  if(body.length>2400){toast('本轮内容超过 2400 字，请减少引用');return}
  const participants=ids.map(participant);
  if(participants.some(a=>!a||!editable(a))){toast('部分负责人暂不可投递，请重新选择');return}
  const batch=crypto.randomUUID();
  show('确认发送给 '+ids.length+' 位负责人',`<p>${participants.map(a=>esc(a.plan.title)).join('、')}</p>
    ${topic?`<h3>${esc(topic)}</h3>`:''}<div class="answer">${esc(body)}</div>
    <p>${kind==='direct'?'这条要求会进入项目原会话，可能触发实际操作。':'每位负责人只收到本轮材料和只读汇报要求，不会自动发起下一轮。'}运行中的会话将排队，空闲会话将尝试只读续聊。发送可能消耗模型额度。</p>
    <div class="row"><button class="outline" id="cancelSend">返回修改</button><button id="confirmSend" class="primary">确认发送 ${ids.length} 条</button></div>`,'preview');
  $('#cancelSend').onclick=()=>{if(kind==='direct'){direct(participants[0]);$('#directive').value=body}else closeModal()};
  $('#confirmSend').onclick=async e=>{
    e.target.disabled=true;$('#cancelSend').disabled=true;
    try{
      await request('/api/dispatch',{batch,kind,owners:ids,topic,body,confirm:true});
      cited.clear();closeModal();await renew();
      toast('已提交投递，请查看回执');
      if(kind==='direct'&&participant(ids[0]))direct(participant(ids[0]));
    }catch(ex){error(ex.message+' 请先核对消息记录。');if($('#confirmSend'))$('#confirmSend').disabled=false}
  };
}
function meeting(){
  if(!meetingReady){picked=new Set(d.leads.filter(a=>active(a)&&a.writable).map(a=>a.id));meetingReady=true}
  $('#meetingPick').innerHTML=`<div class="row"><h2>会前简报</h2><small>${guest()?'公开摘要':'取自最近进展 · 0 token'}</small></div>
     <div class="briefs">${d.leads.map(a=>`<label class="brief block" style="--hue:${paint[idHue(a.id)]}">
       <span class="row"><b>${esc(a.plan.title)}</b>${guest()?tag(a.state):`<input type="checkbox" data-who="${esc(a.id)}" ${a.writable?'':'disabled'} ${picked.has(a.id)?'checked':''}>`}</span><span>${esc(a.progress||a.action)}</span></label>`).join('')}</div>`;
  $('.meetingForm').hidden=guest();
  const posts=(d.posts||[]).filter(p=>p.kind!=='direct');
  const latest=posts[0]?.batch;
  const current=posts.filter(p=>p.batch===latest);
  const history=posts.filter(p=>p.batch!==latest);
  const board=$('#latestRound');
  board.hidden=false;
  const html=!session?'<div class="row wrap block loginCall"><span>项目汇报与会议发言仅在解锁后显示</span><button class="primary" data-unlock>解锁查看回复</button></div>':
      current.length?reportRound(current):'';
  if(board._html!==html){board.innerHTML=html;board._html=html}
  board.hidden=!html;
  $('#rounds').innerHTML=guest()?hint('公开页只展示摘要，讨论内容不会发布。'):
      !session?'<button class="outline" data-unlock>解锁查看会议记录与发言</button>':
      history.length?title('更早的会议','<small>勾选发言，可转给另一位负责人</small>')+
      history.map(p=>postView(p,true)).join(''):'';
}
function startRound(kind){
  if(!session){unlock();return}
  const recipients=d.leads.filter(a=>picked.has(a.id)&&editable(a)).map(a=>a.id);
  const quotes=d.posts.filter(p=>cited.has(p.id)&&p.reply);
  if(kind==='discussion'&&!quotes.length){toast('请先从会议记录中勾选要分享的发言');return}
  let text=$('#agenda').value;
  if(kind==='discussion')text+='\n\n供讨论的发言\n'+quotes.map(p=>'【'+(participant(p.owner)?.plan.title||'项目负责人')+'】'+p.reply).join('\n');
  preview(kind,recipients,$('#topic').value,text);
}


function render(){
  if(!d)return;
  const view=location.hash==='#meeting'?'meeting':'home';
  if(mode!==view){mode=view;window.scrollTo(0,0)}
  const open=d.leads.filter(active).length;
  $('#peopleN').textContent=open;
  $('#connection').textContent=disconnected?'连接中断':timestamp(d.time)+' 更新';
  $('#connection').classList.toggle('on',!disconnected);
  $('#lock').textContent=session?'锁定指挥':'解锁指挥';
  $('#foot').textContent=guest()?'实时只读 · 刷新不调用模型':'实时监控 · 刷新不调用模型 · 主动发送可能产生费用';
  const alerts=[];
  if(guest())alerts.push(disconnected?'实时连接已中断。正在重新连接，旧数据不代表当前运行情况。':'实时只读模式　·　解锁后可查看完整任务、下达要求和召开项目会议。');
  else{
    if(disconnected)alerts.push('实时连接中断。当前数据可能已过期，暂停发送。');
    else if(d.time-d.agentTs>12)alerts.push('会话数据正在同步，暂不可发送。');
    if(!d.cloud.error&&d.cloud.ts&&d.time-d.cloud.ts<65){
      const soon=d.cloud.jobs.filter(j=>j.deadline).map(j=>({id:j.id,left:(Date.parse(j.deadline)/1000-Date.now()/1000)/60})).filter(j=>j.left>0&&j.left<30).sort((a,b)=>a.left-b.left);
      if(soon.length)alerts.push(soon.length+' 台设备将在 30 分钟内到期，最近的是 '+soon[0].id+'，约剩 '+Math.ceil(soon[0].left)+' 分钟。')
    }
    if(d.inventory?.source&&d.inventory.source!=='Teleport'&&d.inventory.ts)alerts.push(d.inventory.reason);
  }
  $('#notice').hidden=!alerts.length;$('#notice').textContent=alerts.join('　');
  for(const el of document.querySelectorAll('nav a'))el.classList.toggle('selected',el.hash==='#'+view);
  $('#viewTitle').textContent=view==='meeting'?'项目会议':'项目负责人';
  $('#team').hidden=view!=='home';$('#meeting').hidden=view!=='meeting';
  $('#resources').classList.toggle('expanded',resourceOpen);
  $('#resources').innerHTML=resourceStrip()+renderResources();
  if(view==='home')team();
  else{$('#tools').innerHTML='';meeting()}
  if(activeDialog.startsWith('chat/')&&$('#threadPosts'))$('#threadPosts').innerHTML=threadPosts(activeDialog.slice(5));
  if(activeDialog.startsWith('resource/')&&$('#resourceData'))$('#resourceData').innerHTML=resourceDetail(activeDialog.slice(9));
}
document.addEventListener('change',e=>{
  const {who,cite}=e.target.dataset;
  const set=who?picked:cited,key=who||cite;
  if(key)e.target.checked?set.add(key):set.delete(key);
});
document.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button)return;
  const item=button.dataset;
  if(button.id==='resourceStrip'){resourceOpen=!resourceOpen;render();return}
  if(item.resource&&session){
    show(({home:'逐卡明细',pools:'资源池余量',api:'模型入口与额度'})[item.resource],
      '<div id="resourceData">'+resourceDetail(item.resource)+'</div>','resource/'+item.resource);
  }
  if(item.filter){filter=item.filter;team()}
  if(item.inspect)inspect(participant(item.inspect));
  if(item.plan)edit(participant(item.plan));
  if(item.chat)direct(participant(item.chat));
  if(item.round)startRound(item.round);
  if(item.unlock!==undefined)unlock();
  if(item.llm!==undefined)show('LLM-Center 额度',`<p>推理密钥不包含个人或项目预算查询权限。请在指挥部 Mac 双击「授权读取LLM额度.command」，完成官方登录。登录成功后，约一分钟内自动更新。</p>
    <p>月度限额是个人硬上限。每日软限只用于提醒。项目密钥可能从项目预算扣费，多个入口的余额不直接相加。</p>
    <a class="link" target="_blank" rel="noreferrer" href="https://llm-center.modelbest.co/profile">查看官方个人额度 ↗</a>`);
});
$('#guide').onclick=()=>show('数据来源与权限',`<h3>资源</h3><p>Cybertron 每 25 秒读取授权池。GPU 进程约每 12 秒采样，空闲配额和可回收候选分开统计。账号及密钥用量每分钟读取，未知额度不会显示为零。</p>
 <h3>负责人</h3><p>展示近 24 小时的主会话及仍在进行的任务。当前进展取自面向用户的公开记录，静默表示缺少新事件。目标为可编辑草案，不自动宣称达标。</p>
 <h3>权限</h3><p>官网实时显示脱敏汇总。指挥密码只由所有者设置，解锁 30 分钟后失效。外部模型以及项目负责人不会因打开页面被唤醒。会议与指令需要预览和确认。</p>`);
if(local&&['#board','#agents','#api','#pools','#nodes'].includes(location.hash))location.replace('/details'+location.hash);
window.addEventListener('hashchange',()=>{if($('#modal').open)closeModal();render()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
refresh();
setInterval(()=>{if(!document.hidden)refresh()},local?2500:4000);

